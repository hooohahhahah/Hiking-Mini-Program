# SOS 短信转发说明

## 1. 当前默认行为

后端默认 `SMS_PROVIDER=mock`，会模拟短信发送，不会真的向手机发送短信。  
用于开发联调和后台流程验证。

涉及文件：
- `server/services/sms.js`
- `server/routes/sos.js`

## 2. 切到阿里云短信

### 2.1 准备工作
1. 开通阿里云短信服务。
2. 申请短信签名（`SignName`）。
3. 申请短信模板（`TemplateCode`）。
4. 创建 AccessKey（`AccessKeyId`/`AccessKeySecret`）。

### 2.2 配置环境变量
在 `server/.env` 中填写：

```env
SMS_PROVIDER=aliyun
ALIYUN_SMS_ACCESS_KEY_ID=你的AccessKeyId
ALIYUN_SMS_ACCESS_KEY_SECRET=你的AccessKeySecret
ALIYUN_SMS_SIGN_NAME=你的短信签名
ALIYUN_SMS_TEMPLATE_CODE=你的短信模板Code
ALIYUN_SMS_REGION_ID=cn-hangzhou
```

### 2.3 重启后端

```powershell
cd e:\毕设\HIKING\server
npm run start
```

## 3. 接口行为

### 3.1 触发发送
- `POST /api/sos/send`
- 创建 SOS 事件并触发短信转发。
- 返回 `alert.smsStatus`、`alert.smsMessage` 等字段。

### 3.2 手动重发
- `POST /api/sos/alerts/:id/resend`
- 用于后台点击“重发短信”。

## 4. 常见问题

1. `CONFIG_MISSING`：环境变量未配齐（密钥/签名/模板缺失）。
2. `PHONE_EMPTY`：没有匹配到可通知手机号。
3. 发送失败但 SOS 事件已创建：属于预期保护行为，事件不会丢失，可在后台重发。

## 5. 注意

1. 小程序端无法绕过用户操作自动发短信，必须由后端调用短信服务商实现。
2. 模板短信内容受审核约束，报警文案需要按模板参数设计。
3. 建议将密钥仅放在后端 `.env`，不要放前端或小程序代码。
