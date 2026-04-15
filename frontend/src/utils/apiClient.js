import axios from 'axios'

const BACKEND = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8000'

const api = axios.create({ baseURL: BACKEND })

// AI Testing
export const getAIDefaults = () => api.get('/ai/defaults')
export const evaluateModel = (modelUrl, datasetUrl) =>
  api.post('/ai/evaluate', { model_url: modelUrl, dataset_url: datasetUrl })

// Cloud Testing
export const getServices = () => api.get('/cloud/services')
export const fireChaos = (service, experiment, duration, profile = 'default') =>
  api.post('/cloud/chaos', { service, experiment, duration, profile })
export const getChaosStatus = (jobId) => api.get(`/cloud/status/${jobId}`)
export const getChaosResults = (jobId) => api.get(`/cloud/results/${jobId}`)
export const restoreService = (service) => api.post(`/cloud/restore/${service}`)

// API Testing
export const getDemoSpecUrl = () => api.get('/apitesting/demo-spec-url')
export const parseSpec = (specContent, specUrl) =>
  api.post('/apitesting/parse', { spec_content: specContent, spec_url: specUrl })
export const generateTests = (specContent, specUrl) =>
  api.post('/apitesting/generate', { spec_content: specContent, spec_url: specUrl })
export const executeTests = (testIds, baseUrl, specContent, specUrl) =>
  api.post('/apitesting/execute', { test_ids: testIds, base_url: baseUrl, spec_content: specContent, spec_url: specUrl })
export const executeAllTests = (baseUrl, specContent, specUrl) =>
  api.post('/apitesting/execute-all', { base_url: baseUrl, spec_content: specContent, spec_url: specUrl })
