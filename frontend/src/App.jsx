import React from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Sidebar from './components/Sidebar.jsx'
import AITestingPage from './pages/AITestingPage.jsx'
import CloudTestingPage from './pages/CloudTestingPage.jsx'
import APITestingPage from './pages/APITestingPage.jsx'
import SUTExplorerPage from './pages/SUTExplorerPage.jsx'
import ResilienceImpactPage from './pages/ResilienceImpactPage.jsx'

export default function App() {
  return (
    <div className="flex h-screen bg-gray-950 overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        <Routes>
          <Route path="/" element={<Navigate to="/sut" replace />} />
          <Route path="/sut" element={<SUTExplorerPage />} />
          <Route path="/ai" element={<AITestingPage />} />
          <Route path="/cloud" element={<CloudTestingPage />} />
          <Route path="/api" element={<APITestingPage />} />
          <Route path="/resilience" element={<ResilienceImpactPage />} />
        </Routes>
      </main>
    </div>
  )
}
