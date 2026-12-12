import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ServiceRequest } from '../types';
import { Wrench, Clock, CheckCircle, AlertTriangle, MessageSquare } from 'lucide-react';

interface ComplaintsPageProps {
  selectedBuildingId: string;
}

export const ComplaintsPage: React.FC<ComplaintsPageProps> = ({ selectedBuildingId }) => {
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedReq, setSelectedReq] = useState<ServiceRequest | null>(null);
  
  const [newStatus, setNewStatus] = useState('IN_PROGRESS');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [updateLoading, setUpdateLoading] = useState(false);

  useEffect(() => {
    if (selectedBuildingId) {
      fetchBuildingRequests();
    }
  }, [selectedBuildingId]);

  const fetchBuildingRequests = async () => {
    setLoading(true);
    try {
      const res = await api.get<ServiceRequest[]>(`/service-requests/building/${selectedBuildingId}`);
      setRequests(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReq) return;
    setUpdateLoading(true);
    try {
      await api.patch(`/service-requests/${selectedReq.id}/status`, {
        status: newStatus,
        resolutionNotes,
      });
      setSelectedReq(null);
      fetchBuildingRequests();
    } catch (err) {
      console.error(err);
    } finally {
      setUpdateLoading(false);
    }
  };

  const getPriorityColor = (p: string) => {
    switch (p) {
      case 'EMERGENCY': return '#ef4444';
      case 'HIGH': return '#f59e0b';
      case 'MEDIUM': return '#3b82f6';
      default: return '#10b981';
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Service Requests & Maintenance Tickets</h2>
        <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Track resident electrical, plumbing, AC, and room maintenance requests</span>
      </div>

      {!selectedBuildingId ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Please select a building from the top dropdown to view maintenance requests.
        </div>
      ) : loading ? (
        <div style={{ color: 'var(--text-muted)' }}>Loading tickets...</div>
      ) : requests.length === 0 ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No service requests or complaints submitted for this building.
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
          {requests.map((req) => (
            <div key={req.id} className="glass-panel" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: getPriorityColor(req.priority), border: `1px solid ${getPriorityColor(req.priority)}`, padding: '2px 8px', borderRadius: '12px' }}>
                  {req.priority}
                </span>
                <span className={`status-badge ${req.status.toLowerCase()}`}>
                  {req.status}
                </span>
              </div>

              <div>
                <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{req.title}</h4>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  Room {req.roomNumber} • Category: {req.category}
                </span>
              </div>

              <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', background: 'var(--bg-primary)', padding: '10px', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                {req.description}
              </p>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span>Resident: {req.studentName} ({req.rollNumber})</span>
                <span>{new Date(req.createdAt).toLocaleDateString()}</span>
              </div>

              <button onClick={() => setSelectedReq(req)} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center', fontSize: '0.8rem' }}>
                Update Ticket Status
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Ticket Update Modal */}
      {selectedReq && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="glass-panel" style={{ width: '420px', padding: '28px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-color)', paddingBottom: '12px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 700 }}>Ticket #{selectedReq.id.slice(0, 8)}</h3>
              <button onClick={() => setSelectedReq(null)} className="btn btn-secondary" style={{ padding: '4px 8px' }}>✕</button>
            </div>

            <form onSubmit={handleUpdateStatus} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Update Status</label>
                <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff' }}>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="WAITING">WAITING FOR PARTS</option>
                  <option value="RESOLVED">RESOLVED</option>
                  <option value="CLOSED">CLOSED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label style={{ fontSize: '0.8rem', fontWeight: 600 }}>Resolution Notes / Action Taken</label>
                <textarea rows={3} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} placeholder="e.g. Replaced faulty circuit breaker" style={{ padding: '10px', borderRadius: '8px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', color: '#fff', resize: 'none' }} />
              </div>

              <button type="submit" disabled={updateLoading} className="btn btn-primary" style={{ justifyContent: 'center', marginTop: '8px' }}>
                {updateLoading ? 'Saving...' : 'Save Ticket Status'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
