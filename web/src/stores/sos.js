import { defineStore } from 'pinia'
import axios from 'axios'

export const useSosStore = defineStore('sos', {
  state: () => ({
    unresolvedSosCount: 0,
    pollTimer: null
  }),
  actions: {
    async fetchUnresolvedCount() {
      try {
        const { data } = await axios.get('http://127.0.0.1:3000/api/sos/unresolved-count')
        this.unresolvedSosCount = Number(data?.count || 0)
      } catch (error) {
        this.unresolvedSosCount = 0
      }
    },
    startPolling() {
      if (this.pollTimer) return
      this.fetchUnresolvedCount()
      this.pollTimer = setInterval(() => {
        this.fetchUnresolvedCount()
      }, 10000)
    },
    stopPolling() {
      if (!this.pollTimer) return
      clearInterval(this.pollTimer)
      this.pollTimer = null
    }
  }
})

