import { createRouter, createWebHistory } from 'vue-router'
import HomePage from '../pages/HomePage.vue'
import SetupPage from '../pages/SetupPage.vue'
import GamePage from '../pages/GamePage.vue'

const routes = [
  { path: '/', component: HomePage },
  { path: '/setup', component: SetupPage },
  { path: '/game', component: GamePage },
]

export default createRouter({
  history: createWebHistory(),
  routes,
})
