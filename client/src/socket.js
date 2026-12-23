import { io } from 'socket.io-client'

const url = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000'

const socket = io(url, { autoConnect: true })

export default socket
