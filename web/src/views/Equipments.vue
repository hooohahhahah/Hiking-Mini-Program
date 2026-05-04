<template>
  <section class="page">
    <AdminPageHeader badge="装备管理" title="装备库 CRUD" subtitle="支持新增、编辑、删除装备，并同步重量信息" />

    <div class="toolbar">
      <el-input v-model="keyword" placeholder="搜索装备名称/类别/品牌/所属用户" clearable />
      <el-button type="primary" @click="openCreateDialog">新增装备</el-button>
    </div>

    <el-table :data="filteredEquipments" stripe border>
      <el-table-column prop="id" label="ID" width="70" />
      <el-table-column prop="name" label="名称" min-width="170" />
      <el-table-column prop="category" label="类别" width="170" />
      <el-table-column prop="brand" label="品牌" width="130" />
      <el-table-column prop="owner" label="所属用户" width="120" />
      <el-table-column prop="weightG" label="重量(g)" width="100" />
      <el-table-column prop="quantity" label="数量" width="80" />
      <el-table-column prop="status" label="状态" width="120" />
      <el-table-column label="操作" width="220" fixed="right">
        <template #default="{ row }">
          <el-button size="small" @click="openEditDialog(row)">编辑</el-button>
          <el-popconfirm title="确认删除该装备？" @confirm="removeEquipment(row.id)">
            <template #reference>
              <el-button size="small" type="danger" plain>删除</el-button>
            </template>
          </el-popconfirm>
          <el-button size="small" type="primary" @click="$router.push(`/equipment-detail/${row.id}`)">详情</el-button>
        </template>
      </el-table-column>
    </el-table>

    <el-dialog v-model="dialogVisible" :title="editForm.id ? '编辑装备' : '新增装备'" width="520px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="名称"><el-input v-model="editForm.name" /></el-form-item>
        <el-form-item label="类别">
          <el-select
            v-model="editForm.category"
            placeholder="请选择类别"
            style="width: 100%"
            :filterable="false"
            :allow-create="false"
          >
            <el-option v-for="item in CATEGORY_OPTIONS" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="品牌"><el-input v-model="editForm.brand" placeholder="请输入品牌" /></el-form-item>
        <el-form-item label="所属用户"><el-input v-model="editForm.owner" /></el-form-item>
        <el-form-item label="重量(g)"><el-input-number v-model="editForm.weightG" :min="0" style="width: 100%" /></el-form-item>
        <el-form-item label="数量"><el-input-number v-model="editForm.quantity" :min="1" style="width: 100%" /></el-form-item>
        <el-form-item label="状态"><el-input v-model="editForm.status" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveEquipment">保存</el-button>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import axios from 'axios'
import { ElMessage } from 'element-plus'
import AdminPageHeader from '../components/AdminPageHeader.vue'

const CATEGORY_OPTIONS = [
  '服装类',
  '背负系统',
  '露营睡眠系统',
  '炊具与饮食',
  '徒步与行进器材',
  '照明与电子设备',
  '工具与应急',
  '个人护理与配件'
]

const equipments = ref([])
const keyword = ref('')
const dialogVisible = ref(false)

const emptyForm = () => ({
  id: null,
  name: '',
  category: '服装类',
  brand: '',
  owner: '',
  weightG: 0,
  quantity: 1,
  status: '启用中'
})

const editForm = ref(emptyForm())

const filteredEquipments = computed(() =>
  equipments.value.filter((item) => {
    const text = `${item.name || ''} ${item.category || ''} ${item.brand || ''} ${item.owner || ''}`.toLowerCase()
    return text.includes(keyword.value.toLowerCase())
  })
)

async function fetchEquipments() {
  const response = await axios.get('http://127.0.0.1:3000/api/equipment/list')
  equipments.value = response.data.equipments || []
}

function openCreateDialog() {
  editForm.value = emptyForm()
  dialogVisible.value = true
}

function openEditDialog(item) {
  editForm.value = { ...emptyForm(), ...item, brand: item.brand || '' }
  dialogVisible.value = true
}

async function saveEquipment() {
  const payload = { ...editForm.value, brand: String(editForm.value.brand || '').trim() || '未填写' }
  if (payload.id) {
    const response = await axios.put(`http://127.0.0.1:3000/api/equipment/${payload.id}`, payload)
    equipments.value = equipments.value.map((item) => (item.id === payload.id ? response.data.equipment : item))
    ElMessage.success('装备已更新')
  } else {
    const response = await axios.post('http://127.0.0.1:3000/api/equipment', payload)
    equipments.value = [response.data.equipment, ...equipments.value]
    ElMessage.success('装备已新增')
  }
  dialogVisible.value = false
}

async function removeEquipment(id) {
  await axios.delete(`http://127.0.0.1:3000/api/equipment/${id}`)
  equipments.value = equipments.value.filter((item) => item.id !== id)
  ElMessage.success('装备已删除')
}

onMounted(fetchEquipments)
</script>

<style scoped>
.page {
  padding: 24px;
}

.toolbar {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) 120px;
  gap: 12px;
  margin-bottom: 16px;
}
</style>
