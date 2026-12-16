
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',

  SUPER_ADMIN: '/super-admin',
  BUSINESS_ADMIN: '/business-admin',
  CASHIER: '/cashier',
  WAITER: '/waiter',
  CHEF: '/chef',
  DELIVERY_RIDER: '/delivery-rider',
  CUSTOMER: '/customer',

  UNAUTHORIZED: '/unauthorized',
  NOT_FOUND: '*',
}

// Get the dashboard path for each role
export const ROLE_DASHBOARDS = {
  SUPER_ADMIN: ROUTES.SUPER_ADMIN,
  BUSINESS_ADMIN: ROUTES.BUSINESS_ADMIN,
  CASHIER: ROUTES.CASHIER,
  WAITER: ROUTES.WAITER,
  CHEF: ROUTES.CHEF,
  DELIVERY_RIDER: ROUTES.DELIVERY_RIDER,
  CUSTOMER: ROUTES.CUSTOMER,
}
