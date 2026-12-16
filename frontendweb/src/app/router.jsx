// What does this do?
// - / displays your Smart Hotel landing page.
// - Any unknown URL displays the Not Found page.
// - Later, we will add login, dashboards, and protected routes.



import { createBrowserRouter } from 'react-router-dom'

import App from '../App'
import NotFound from '../pages/errors/NotFound'

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
  },
  {
    path: '*',
    element: <NotFound />,
  },
])

export default router
