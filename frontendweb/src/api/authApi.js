// Now we will connect the frontend authentication system to your existing backend.


import axiosInstance from './axiosInstance'

// User login
export const loginUser = async (credentials) => {
  const response = await axiosInstance.post(
    '/auth/login',
    credentials
  )

  return response.data
}

// Register a new user
export const registerUser = async (userData) => {
  const response = await axiosInstance.post(
    '/auth/register',
    userData
  )

  return response.data
}
// Returns the actual JSON response from your backend.
// login and registration requests.