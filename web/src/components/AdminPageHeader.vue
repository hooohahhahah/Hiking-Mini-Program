<template>
  <section class="admin-page-header">
    <div class="header-copy">
      <span v-if="badge" class="header-badge">{{ badge }}</span>
      <h1>{{ title }}</h1>
      <p>{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="header-actions">
      <slot name="actions"></slot>
    </div>
  </section>
</template>

<script setup>
defineProps({
  badge: {
    type: String,
    default: ''
  },
  title: {
    type: String,
    required: true
  },
  subtitle: {
    type: String,
    default: ''
  }
})
</script>

<style scoped>
.admin-page-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 18px;
  margin-bottom: 20px;
  padding: 22px 24px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.84);
  box-shadow: 0 16px 40px rgba(15, 23, 42, 0.06);
}

.header-copy h1 {
  margin: 0;
  color: #17352d;
  font-size: 30px;
}

.header-copy p {
  margin: 10px 0 0;
  color: #667085;
  line-height: 1.7;
}

.header-badge {
  display: inline-flex;
  margin-bottom: 12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: #edf7f3;
  color: #0f7a5c;
  font-size: 13px;
  font-weight: 600;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 900px) {
  .admin-page-header {
    flex-direction: column;
  }

  .header-copy h1 {
    font-size: 26px;
  }
}
</style>
