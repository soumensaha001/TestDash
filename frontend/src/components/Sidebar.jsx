import React from 'react'
import { NavLink } from 'react-router-dom'
import { Brain, Cloud, Code2, Activity, Layers } from 'lucide-react'

const navItems = [
  { to: '/sut',        icon: Layers,   label: 'Systems Under Test', color: 'text-amber-400' },
  { to: '/ai',         icon: Brain,    label: 'AI Testing',         color: 'text-violet-400' },
  { to: '/cloud',      icon: Cloud,    label: 'Cloud Chaos',        color: 'text-blue-400'   },
  { to: '/api',        icon: Code2,    label: 'API Testing',        color: 'text-emerald-400' },
  { to: '/resilience', icon: Activity, label: 'Resilience Demo',    color: 'text-orange-400' },
]

export default function Sidebar() {
  return (
    <aside className="w-64 bg-gray-900 border-r border-gray-800 flex flex-col">
      {/* Logo */}
      <div className="px-6 py-5 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <Activity className="text-primary-400 w-7 h-7" />
          <div>
            <p className="font-bold text-white text-sm leading-none">TestDash</p>
            <p className="text-gray-500 text-xs mt-0.5">Hackathon 2027</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, icon: Icon, label, color }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all ${
                isActive
                  ? 'bg-gray-800 text-white font-medium'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
              }`
            }
          >
            <Icon className={`w-5 h-5 ${color}`} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-6 py-4 border-t border-gray-800">
        <p className="text-xs text-gray-600">All systems monitored</p>
        <div className="flex items-center gap-1.5 mt-1">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
          <span className="text-xs text-gray-500">Live</span>
        </div>
      </div>
    </aside>
  )
}
