<template>
  <div class="login-page">
    <div class="bg-layer"></div>
    <div class="aurora aurora-a"></div>
    <div class="aurora aurora-b"></div>

    <main class="login-shell">
      <section class="hero-panel">
        <div class="hero-mask"></div>
        <div class="hero-copy">
          <p class="hero-kicker">HIKING ADMIN</p>
          <h1>行云赋后台管理</h1>
          <p>让路线、轨迹、活动与安全管理更高效。</p>
        </div>
      </section>

      <section class="form-panel">
        <h2>管理员登录</h2>
        <el-form ref="formRef" :model="form" :rules="rules" label-position="top" @keyup.enter="onSubmit">
          <el-form-item label="用户名" prop="username">
            <el-input v-model="form.username" placeholder="请输入用户名" clearable />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input v-model="form.password" type="password" show-password placeholder="请输入密码" />
          </el-form-item>

          <el-button class="submit-btn" :loading="loading" @click="onSubmit">登录</el-button>
        </el-form>
      </section>
    </main>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import axios from 'axios'

const router = useRouter()
const formRef = ref(null)
const loading = ref(false)

const form = reactive({
  username: 'admin',
  password: 'admin123'
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

function getApiBase() {
  return localStorage.getItem('adminApiBaseUrl') || 'http://127.0.0.1:3000'
}

async function onSubmit() {
  if (!formRef.value) return

  try {
    await formRef.value.validate()
    loading.value = true

    const res = await axios.post(`${getApiBase()}/api/user/login`, {
      username: String(form.username || '').trim(),
      password: String(form.password || ''),
      adminOnly: true
    })

    const token = res?.data?.token
    const user = res?.data?.user
    if (!token || !user) {
      ElMessage.error('登录返回异常，请检查后端接口')
      return
    }

    localStorage.setItem('token', token)
    localStorage.setItem('user', JSON.stringify(user))
    ElMessage.success('登录成功')
    router.replace('/')
  } catch (error) {
    const code = error?.response?.status
    const msg = error?.response?.data?.message
    if (code === 401) ElMessage.error(msg || '用户名或密码错误')
    else if (code === 403) ElMessage.error(msg || '当前账号无管理员权限')
    else ElMessage.error(msg || '登录失败，请确认后端服务已启动')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-page {
  position: relative;
  min-height: 100vh;
  overflow: hidden;
  display: grid;
  place-items: center;
  padding: 32px;
  background: #071528;
}

.bg-layer {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(120deg, rgba(7, 21, 40, 0.78), rgba(10, 36, 68, 0.46)),
    url('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=2100&q=80');
  background-size: cover;
  background-position: center;
  transform: scale(1.06);
  animation: slow-pan 22s ease-in-out infinite alternate;
}

.aurora {
  position: absolute;
  border-radius: 999px;
  filter: blur(40px);
  opacity: 0.38;
  pointer-events: none;
}

.aurora-a {
  width: 420px;
  height: 420px;
  left: -100px;
  top: -120px;
  background: radial-gradient(circle, rgba(91, 156, 255, 0.95) 0%, rgba(91, 156, 255, 0) 70%);
  animation: float-a 9s ease-in-out infinite;
}

.aurora-b {
  width: 360px;
  height: 360px;
  right: -80px;
  bottom: -110px;
  background: radial-gradient(circle, rgba(131, 203, 255, 0.9) 0%, rgba(131, 203, 255, 0) 72%);
  animation: float-b 11s ease-in-out infinite;
}

.login-shell {
  position: relative;
  z-index: 2;
  width: min(1160px, 100%);
  min-height: 620px;
  display: grid;
  grid-template-columns: 1.15fr 0.85fr;
  border-radius: 26px;
  overflow: hidden;
  background: rgba(9, 23, 43, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(12px);
  box-shadow: 0 24px 80px rgba(5, 14, 28, 0.45);
}

.hero-panel {
  position: relative;
  display: flex;
  align-items: flex-end;
  padding: 52px;
  background:
    linear-gradient(160deg, rgba(16, 57, 100, 0.58), rgba(11, 30, 59, 0.85)),
    url('https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1400&q=80');
  background-size: cover;
  background-position: center;
}

.hero-mask {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(7, 16, 32, 0.15), rgba(7, 16, 32, 0.62));
}

.hero-copy {
  position: relative;
  color: #f7fbff;
  max-width: 520px;
  animation: rise-in 0.8s ease-out both;
}

.hero-kicker {
  margin: 0 0 14px;
  font-size: 13px;
  letter-spacing: 0.16em;
  opacity: 0.85;
}

.hero-copy h1 {
  margin: 0;
  font-size: 56px;
  line-height: 1.12;
  font-weight: 700;
}

.hero-copy p {
  margin: 18px 0 0;
  font-size: 18px;
  line-height: 1.8;
  color: rgba(243, 249, 255, 0.9);
}

.form-panel {
  padding: 58px 52px;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  flex-direction: column;
  justify-content: center;
  animation: rise-in 0.95s ease-out both;
}

.form-panel h2 {
  margin: 0 0 22px;
  font-size: 42px;
  color: #0f2749;
}

.submit-btn {
  width: 100%;
  height: 52px;
  margin-top: 10px;
  border: none;
  border-radius: 12px;
  font-size: 17px;
  font-weight: 600;
  color: #0f2f57;
  background: #ffffff;
  box-shadow:
    inset 0 0 0 1px rgba(16, 50, 90, 0.24),
    0 14px 26px rgba(15, 39, 73, 0.16);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}

.submit-btn:hover {
  transform: translateY(-1px);
  box-shadow:
    inset 0 0 0 1px rgba(16, 50, 90, 0.3),
    0 18px 34px rgba(15, 39, 73, 0.2);
}

:deep(.el-form-item__label) {
  color: #36516f;
  font-size: 14px;
}

:deep(.el-input__wrapper) {
  min-height: 48px;
  border-radius: 12px;
  box-shadow: 0 0 0 1px rgba(15, 46, 84, 0.12) inset;
}

:deep(.el-input__wrapper.is-focus) {
  box-shadow: 0 0 0 1px #3b7bc8 inset;
}

@keyframes slow-pan {
  0% {
    transform: scale(1.06) translate3d(0, 0, 0);
  }
  100% {
    transform: scale(1.12) translate3d(-24px, -14px, 0);
  }
}

@keyframes rise-in {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes float-a {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(20px, -12px, 0);
  }
}

@keyframes float-b {
  0%,
  100% {
    transform: translate3d(0, 0, 0);
  }
  50% {
    transform: translate3d(-16px, 14px, 0);
  }
}

@media (max-width: 960px) {
  .login-page {
    padding: 14px;
  }

  .login-shell {
    grid-template-columns: 1fr;
    min-height: auto;
  }

  .hero-panel {
    min-height: 280px;
    padding: 28px;
  }

  .hero-copy h1 {
    font-size: 34px;
  }

  .hero-copy p {
    font-size: 15px;
  }

  .form-panel {
    padding: 30px 24px;
  }

  .form-panel h2 {
    font-size: 30px;
    margin-bottom: 14px;
  }
}
</style>
