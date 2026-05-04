const crypto = require('crypto')

function percentEncode(value) {
  return encodeURIComponent(value)
    .replace(/\+/g, '%20')
    .replace(/\*/g, '%2A')
    .replace(/%7E/g, '~')
}

function buildAliyunSignedUrl(params) {
  const accessKeyId = process.env.ALIYUN_SMS_ACCESS_KEY_ID
  const accessKeySecret = process.env.ALIYUN_SMS_ACCESS_KEY_SECRET

  const commonParams = {
    AccessKeyId: accessKeyId,
    Action: 'SendSms',
    Format: 'JSON',
    RegionId: process.env.ALIYUN_SMS_REGION_ID || 'cn-hangzhou',
    SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: crypto.randomUUID(),
    SignatureVersion: '1.0',
    Timestamp: new Date().toISOString(),
    Version: '2017-05-25',
    ...params
  }

  const sortedKeys = Object.keys(commonParams).sort()
  const canonicalizedQuery = sortedKeys.map((key) => `${percentEncode(key)}=${percentEncode(commonParams[key])}`).join('&')
  const stringToSign = `GET&%2F&${percentEncode(canonicalizedQuery)}`
  const signature = crypto
    .createHmac('sha1', `${accessKeySecret}&`)
    .update(stringToSign)
    .digest('base64')

  return `https://dysmsapi.aliyuncs.com/?Signature=${percentEncode(signature)}&${canonicalizedQuery}`
}

async function sendViaAliyun({ phoneNumbers, templateParams }) {
  const accessKeyId = process.env.ALIYUN_SMS_ACCESS_KEY_ID
  const accessKeySecret = process.env.ALIYUN_SMS_ACCESS_KEY_SECRET
  const signName = process.env.ALIYUN_SMS_SIGN_NAME
  const templateCode = process.env.ALIYUN_SMS_TEMPLATE_CODE

  if (!accessKeyId || !accessKeySecret || !signName || !templateCode) {
    return {
      success: false,
      provider: 'aliyun',
      code: 'CONFIG_MISSING',
      message: '阿里云短信密钥、签名或模板未配置'
    }
  }

  const url = buildAliyunSignedUrl({
    PhoneNumbers: phoneNumbers.join(','),
    SignName: signName,
    TemplateCode: templateCode,
    TemplateParam: JSON.stringify(templateParams)
  })

  const response = await fetch(url)
  const data = await response.json()

  if (!response.ok || data.Code !== 'OK') {
    return {
      success: false,
      provider: 'aliyun',
      code: data.Code || `HTTP_${response.status}`,
      message: data.Message || '阿里云短信发送失败',
      raw: data
    }
  }

  return {
    success: true,
    provider: 'aliyun',
    code: data.Code,
    message: '短信发送成功',
    bizId: data.BizId,
    requestId: data.RequestId
  }
}

async function sendViaMock({ phoneNumbers, templateParams }) {
  return {
    success: true,
    provider: 'mock',
    code: 'MOCK_OK',
    message: `模拟发送成功，已生成 ${phoneNumbers.length} 条通知`,
    preview: templateParams
  }
}

function hashSha256(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex')
}

function hmacSha256(key, text, encoding) {
  return crypto.createHmac('sha256', key).update(text, 'utf8').digest(encoding)
}

function normalizeChinesePhone(phone) {
  const raw = String(phone || '').trim()
  if (!raw) return ''
  if (raw.startsWith('+')) return raw
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 11 && digits.startsWith('1')) return `+86${digits}`
  return `+${digits}`
}

function buildTencentTemplateParamSet(templateParams = {}) {
  if (Array.isArray(templateParams)) return templateParams.map((item) => String(item ?? ''))
  if (templateParams && typeof templateParams === 'object') {
    return Object.values(templateParams).map((item) => String(item ?? ''))
  }
  return [String(templateParams ?? '')]
}

async function sendViaTencent({ phoneNumbers, templateParams }) {
  const secretId = process.env.TENCENT_SMS_SECRET_ID
  const secretKey = process.env.TENCENT_SMS_SECRET_KEY
  const sdkAppId = process.env.TENCENT_SMS_SDK_APP_ID
  const signName = process.env.TENCENT_SMS_SIGN_NAME
  const templateId = process.env.TENCENT_SMS_TEMPLATE_ID
  const region = process.env.TENCENT_SMS_REGION || 'ap-guangzhou'
  const host = process.env.TENCENT_SMS_ENDPOINT || 'sms.tencentcloudapi.com'

  if (!secretId || !secretKey || !sdkAppId || !signName || !templateId) {
    return {
      success: false,
      provider: 'tencent',
      code: 'CONFIG_MISSING',
      message: '腾讯云短信参数未配置完整（SecretId/SecretKey/SdkAppId/SignName/TemplateId）'
    }
  }

  const normalizedPhones = phoneNumbers.map(normalizeChinesePhone).filter(Boolean)
  if (!normalizedPhones.length) {
    return {
      success: false,
      provider: 'tencent',
      code: 'PHONE_EMPTY',
      message: '没有可发送的手机号'
    }
  }

  const action = 'SendSms'
  const version = '2021-01-11'
  const service = 'sms'
  const algorithm = 'TC3-HMAC-SHA256'
  const timestamp = Math.floor(Date.now() / 1000)
  const date = new Date(timestamp * 1000).toISOString().slice(0, 10)

  const payloadObj = {
    SmsSdkAppId: String(sdkAppId),
    SignName: String(signName),
    TemplateId: String(templateId),
    TemplateParamSet: buildTencentTemplateParamSet(templateParams),
    PhoneNumberSet: normalizedPhones
  }
  const payload = JSON.stringify(payloadObj)

  const canonicalUri = '/'
  const canonicalQueryString = ''
  const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\n`
  const signedHeaders = 'content-type;host'
  const hashedRequestPayload = hashSha256(payload)
  const canonicalRequest = `POST\n${canonicalUri}\n${canonicalQueryString}\n${canonicalHeaders}\n${signedHeaders}\n${hashedRequestPayload}`

  const credentialScope = `${date}/${service}/tc3_request`
  const hashedCanonicalRequest = hashSha256(canonicalRequest)
  const stringToSign = `${algorithm}\n${timestamp}\n${credentialScope}\n${hashedCanonicalRequest}`

  const secretDate = hmacSha256(`TC3${secretKey}`, date)
  const secretService = hmacSha256(secretDate, service)
  const secretSigning = hmacSha256(secretService, 'tc3_request')
  const signature = hmacSha256(secretSigning, stringToSign, 'hex')

  const authorization = `${algorithm} Credential=${secretId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`

  const response = await fetch(`https://${host}`, {
    method: 'POST',
    headers: {
      Authorization: authorization,
      'Content-Type': 'application/json; charset=utf-8',
      Host: host,
      'X-TC-Action': action,
      'X-TC-Timestamp': String(timestamp),
      'X-TC-Version': version,
      'X-TC-Region': region
    },
    body: payload
  })

  const data = await response.json()
  if (!response.ok) {
    return {
      success: false,
      provider: 'tencent',
      code: `HTTP_${response.status}`,
      message: data?.Response?.Error?.Message || '腾讯云短信请求失败',
      raw: data
    }
  }

  if (data?.Response?.Error) {
    return {
      success: false,
      provider: 'tencent',
      code: data.Response.Error.Code || 'TC_ERROR',
      message: data.Response.Error.Message || '腾讯云短信发送失败',
      requestId: data?.Response?.RequestId,
      raw: data
    }
  }

  const statusList = Array.isArray(data?.Response?.SendStatusSet) ? data.Response.SendStatusSet : []
  const failed = statusList.find((item) => String(item.Code || '').toLowerCase() !== 'ok')
  if (failed) {
    return {
      success: false,
      provider: 'tencent',
      code: failed.Code || 'SEND_FAIL',
      message: failed.Message || '部分短信发送失败',
      requestId: data?.Response?.RequestId,
      raw: data
    }
  }

  return {
    success: true,
    provider: 'tencent',
    code: 'OK',
    message: `短信发送成功，共 ${statusList.length || normalizedPhones.length} 条`,
    requestId: data?.Response?.RequestId,
    raw: data
  }
}

async function sendEmergencySms({ phoneNumbers, templateParams }) {
  const provider = (process.env.SMS_PROVIDER || 'mock').toLowerCase()

  if (!phoneNumbers || phoneNumbers.length === 0) {
    return {
      success: false,
      provider,
      code: 'PHONE_EMPTY',
      message: '没有可发送的手机号'
    }
  }

  if (provider === 'aliyun') {
    return sendViaAliyun({ phoneNumbers, templateParams })
  }
  if (provider === 'tencent') {
    return sendViaTencent({ phoneNumbers, templateParams })
  }

  return sendViaMock({ phoneNumbers, templateParams })
}

module.exports = {
  sendEmergencySms
}
