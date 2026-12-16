
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  BUSINESS_ADMIN: 'BUSINESS_ADMIN',
  CASHIER: 'CASHIER',
  WAITER: 'WAITER',
  CHEF: 'CHEF',
  DELIVERY_RIDER: 'DELIVERY_RIDER',
  CUSTOMER: 'CUSTOMER',
}

// All supported user roles
export const ALL_ROLES = Object.values(ROLES)


// We use the same role names as your backend