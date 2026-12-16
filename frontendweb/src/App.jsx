
import { Building2, Hotel, Utensils, Users, ShieldCheck } from 'lucide-react'

function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navigation */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-600 p-2 text-white">
              <Building2 size={25} />
            </div>

            <div>
              <h1 className="text-xl font-bold">Smart Hotel</h1>
              <p className="text-xs text-slate-500">
                Hotel & Restaurant Management
              </p>
            </div>
          </div>

          <button className="rounded-lg bg-blue-600 px-5 py-2.5 font-medium text-white transition hover:bg-blue-700">
            Sign In
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-7xl px-6">
        <section className="grid min-h-[75vh] items-center gap-12 py-16 md:grid-cols-2">
          <div>
            <span className="inline-block rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
              Complete Business Management Platform
            </span>

            <h2 className="mt-6 text-4xl font-extrabold leading-tight md:text-6xl">
              Manage Your Hotel
              <span className="text-blue-600"> Smarter.</span>
            </h2>

            <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">
              Manage hotel rooms, restaurant orders, staff, payments,
              inventory, and business reports from one powerful platform.
            </p>

            <div className="mt-8 flex flex-wrap gap-4">
              <button className="rounded-lg bg-blue-600 px-7 py-3 font-semibold text-white shadow-lg shadow-blue-200 transition hover:bg-blue-700">
                Get Started
              </button>

              <button className="rounded-lg border border-slate-300 bg-white px-7 py-3 font-semibold text-slate-700 transition hover:bg-slate-100">
                Learn More
              </button>
            </div>
          </div>

          {/* Platform Features */}
          <div className="grid grid-cols-2 gap-4">
            <FeatureCard
              icon={<Hotel size={30} />}
              title="Hotel Management"
              description="Rooms and bookings"
            />

            <FeatureCard
              icon={<Utensils size={30} />}
              title="Restaurant POS"
              description="Orders and payments"
            />

            <FeatureCard
              icon={<Users size={30} />}
              title="Staff Management"
              description="Roles and permissions"
            />

            <FeatureCard
              icon={<ShieldCheck size={30} />}
              title="Business Security"
              description="Protected business data"
            />
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-slate-200 py-6 text-center text-sm text-slate-500">
          © 2026 Smart Hotel & Restaurant SaaS. All rights reserved.
        </footer>
      </main>
    </div>
  )
}

function FeatureCard({ icon, title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg">
      <div className="mb-5 inline-flex rounded-xl bg-blue-100 p-3 text-blue-600">
        {icon}
      </div>

      <h3 className="font-bold">{title}</h3>

      <p className="mt-2 text-sm text-slate-500">
        {description}
      </p>
    </div>
  )
}

export default App
