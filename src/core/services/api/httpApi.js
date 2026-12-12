// Real backend implementasiyası. Hər metod mockApi ilə eyni ad və eyni cavab formasına malikdir.
// Endpoint-lərin tam təsviri: docs/API.md
import { getAuthToken, http } from './client';
import { getConfig } from '../../config';

const handlers = { calls: new Set(), notifications: new Set(), family: new Set(), phone: new Set(), staff: new Set(), reasons: new Set() };
let socket = null;

// Server mesajı: { "channel": "calls", "type": "call.upserted", "call": {...} }
function ensureSocket() {
  if (socket || typeof WebSocket === 'undefined') return;
  socket = new WebSocket(`${getConfig().wsUrl}?token=${encodeURIComponent(getAuthToken() ?? '')}`);
  socket.onmessage = (event) => {
    try {
      const { channel, ...payload } = JSON.parse(event.data);
      handlers[channel]?.forEach((handler) => handler(payload));
    } catch {
      // Tanınmayan mesaj nəzərə alınmır.
    }
  };
  socket.onclose = () => {
    socket = null;
    const hasListeners = Object.values(handlers).some((set) => set.size > 0);
    if (hasListeners && getAuthToken()) setTimeout(ensureSocket, 3000);
  };
}

export const httpApi = {
  // Sessiya
  resumeSession() {},
  login: (credentials) => http.post('/auth/login', credentials),
  verifyIdentity: (data) => http.post('/auth/identity/verify', data),
  simaStart: (data) => http.post('/auth/sima/start', data),
  simaStatus: (requestId) => http.get(`/auth/sima/${requestId}`),
  register: (data) => http.post('/auth/register', data),
  requestOtp: (phone) => http.post('/auth/otp/request', { phone }),
  verifyOtp: (phone, code) => http.post('/auth/otp/verify', { phone, code }),
  resetPassword: (data) => http.post('/auth/password/reset', data),
  logout: () => http.post('/auth/logout'),
  changePassword: (data) => http.post('/auth/password/change', data),

  // Admin
  getStaff: () => http.get('/admin/staff'),
  inviteStaff: (data) => http.post('/admin/staff', data),
  updateStaff: (id, patch) => http.patch(`/admin/staff/${id}`, patch),
  setStaffStatus: (id, status) => http.post(`/admin/staff/${id}/status`, { status }),
  resetStaffPassword: (id) => http.post(`/admin/staff/${id}/reset-password`),
  updateHospital: (id, patch) => http.patch(`/admin/hospitals/${id}`, patch),
  updateAmbulance: (id, patch) => http.patch(`/admin/ambulances/${id}`, patch),
  addAmbulance: (data) => http.post('/admin/ambulances', data),
  getAudit: () => http.get('/admin/audit'),

  // Tibbi profil
  getProfile: () => http.get('/profile'),
  updateProfile: (patch) => http.patch('/profile', patch),
  addRecord: (record) => http.post('/profile/records', record),

  // Ailə
  getFamily: () => http.get('/family'),
  inviteFamily: (data) => http.post('/family', data),
  acceptFamilyInvite: (id) => http.post(`/family/${id}/accept`),
  updateFamilyMember: (id, patch) => http.patch(`/family/${id}`, patch),
  removeFamilyMember: (id) => http.del(`/family/${id}`),
  getFamilyLinks: () => http.get('/family/links'),
  joinFamily: (data) => http.post('/family/links', data),
  leaveFamily: (id) => http.del(`/family/links/${id}`),

  // Resurslar
  getHospitals: () => http.get('/hospitals'),
  // Çağırış növləri (müdir idarə edir)
  getReasons: () => http.get('/reasons'),
  createReason: (data) => http.post('/reasons', data),
  updateReason: (id, patch) => http.patch(`/reasons/${id}`, patch),
  getPharmacies: () => http.get('/pharmacies'),
  getAmbulances: () => http.get('/ambulances'),

  // Çağırışlar
  getCalls: () => http.get('/calls'),
  getMyCalls: () => http.get('/calls/mine'),
  createCall: (payload) => http.post('/calls', payload),
  updateCall: (id, patch) => http.patch(`/calls/${id}`, patch),
  cancelCall: (id) => http.post(`/calls/${id}/cancel`),
  // Səs faylı əvvəlcə /uploads-a yüklənir (multipart), sonra URL göndərilir: { text, voice: { url, seconds } }.
  sendCallMessage: (id, text, voice = null) => http.post(`/calls/${id}/messages`, { text, voice }),
  replyAsFamily: (id, data) => http.post(`/calls/${id}/family-replies`, data),
  // İşçi paneli: qəbul, zəng vərəqəsi, ötürmə, reyestr sorğusu
  acceptCall: (id) => http.post(`/calls/${id}/accept`),
  createPhoneCall: (data) => http.post('/calls/phone', data),
  transferCall: (id, toId) => http.post(`/calls/${id}/transfer`, { to: toId }),
  lookupPatient: (data) => http.post('/registry/lookup', data),
  addCallNote: (id, text) => http.post(`/calls/${id}/notes`, { text }),

  // Zəng paneli (telefoniya) və komanda
  getPhoneCalls: () => http.get('/phone/calls'),
  answerPhone: (id) => http.post(`/phone/calls/${id}/answer`),
  holdPhone: (id, held = true) => http.post(`/phone/calls/${id}/hold`, { held }),
  endPhone: (id) => http.post(`/phone/calls/${id}/end`),
  dialPhone: (data) => http.post('/phone/calls', data),
  rejectPhone: (id) => http.post(`/phone/calls/${id}/reject`),
  setPhoneOutcome: (id, data) => http.post(`/phone/calls/${id}/outcome`, data),
  setPresence: (presence) => http.put('/staff/me/presence', { presence }),
  getTeam: () => http.get('/team'),
  // Müdir: dispetçerin masası (phone | app). Açıq işi varsa cavabda pendingDesk olur.
  setMemberDesk: (id, desk) => http.put(`/team/${id}/desk`, { desk }),
  // Ünvan axtarışı (backend xəritə xidmətinə yönləndirir).
  searchAddress: (query) => http.get(`/geo/search?q=${encodeURIComponent(query)}`),

  // Dərmanlar
  getMedications: () => http.get('/medications'),
  addMedication: (data) => http.post('/medications', data),
  updateMedication: (id, patch) => http.patch(`/medications/${id}`, patch),
  removeMedication: (id) => http.del(`/medications/${id}`),
  getIntakes: () => http.get('/intakes'),
  logIntake: (data) => http.put('/intakes', data),

  // Bildirişlər
  getNotifications: () => http.get('/notifications'),
  markNotificationsRead: () => http.post('/notifications/read'),


  // Real-time
  subscribe(channel, handler) {
    handlers[channel].add(handler);
    ensureSocket();
    return () => handlers[channel].delete(handler);
  },
};
