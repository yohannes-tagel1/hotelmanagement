//  Connect React to your backend
// We will now create the central Axios configuration


import axios from 'axios'

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
})

// Attach authentication token to protected API requests
axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token')

    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }

    return config
  },
  (error) => Promise.reject(error)
)

// Handle API errors
axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      console.error(
        'API Error:',
        error.response.status,
        error.response.data
      )
    } else if (error.request) {
      console.error('Backend is not responding.')
    } else {
      console.error('Request Error:', error.message)
    }

    return Promise.reject(error)
  }
)

export default axiosInstance


// What does this file do?
// 1. Connects React to your Node.js backend.
// 2. Sends JSON requests.
// 3. Automatically attaches the JWT token when available.
// 4. Reports API errors.
// 5. Uses a 15-second timeout.
