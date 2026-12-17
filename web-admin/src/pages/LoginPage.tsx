import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { AuthResponse } from '../types';
import { ShieldCheck, Lock, Mail, ArrowRight, GraduationCap, Eye, EyeOff } from 'lucide-react';
import { LanguageTogglePill, useLanguage } from '../i18n/LanguageContext';

interface StudentAssistItem {
  studentCode: string;
  fullName: string;
  email: string;
  assignedBedCode?: string | null;
}

interface LoginPageProps {
  onLoginSuccess: (authData: AuthResponse) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [studentAssist, setStudentAssist] = useState<StudentAssistItem[]>([]);

  useEffect(() => {
    const loadAssist = async () => {
      try {
        const res = await api.get<StudentAssistItem[]>('/auth/student-assist');
        setStudentAssist(res.data || []);
      } catch {
        // Fallback silently if endpoint unavailable
      }
    };
    loadAssist();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await api.post<AuthResponse>('/auth/login', { email, password });
      localStorage.setItem('accessToken', res.data.accessToken);
      localStorage.setItem('refreshToken', res.data.refreshToken);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      onLoginSuccess(res.data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = (roleEmail: string, rolePass: string) => {
    setEmail(roleEmail);
    setPassword(rolePass);
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        background: 'linear-gradient(135deg, #eff6ff 0%, #f4f7fb 55%, #e0e7ff 100%)',
      }}
    >
      <div
        style={{
          width: '450px',
          maxWidth: '100%',
          background: '#ffffff',
          borderRadius: '18px',
          border: '1px solid #e5e7eb',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.08)',
          padding: '34px',
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          color: '#111827',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '-10px' }}>
          <LanguageTogglePill compact />
        </div>

        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '54px',
              height: '54px',
              borderRadius: '14px',
              background: '#1d4ed8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              boxShadow: '0 8px 20px rgba(29, 78, 216, 0.3)',
            }}
          >
            <ShieldCheck size={28} />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: '6px', color: '#111827' }}>
            {t('brand.title')}
          </h2>
          <span style={{ fontSize: '0.85rem', color: '#6b7280' }}>
            {t('login.subtitle')}
          </span>
        </div>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '8px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontSize: '0.85rem',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>{t('login.email')}</label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: '#f9fafb',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
              }}
            >
              <Mail size={18} color="#6b7280" />
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@greenview.com, student email, or GV ID"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#111827',
                  width: '100%',
                  fontSize: '0.9rem',
                }}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label style={{ fontSize: '0.8rem', fontWeight: 600, color: '#374151' }}>{t('login.password')}</label>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                background: '#f9fafb',
                padding: '10px 14px',
                borderRadius: '10px',
                border: '1px solid #d1d5db',
              }}
            >
              <Lock size={18} color="#6b7280" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#111827',
                  width: '100%',
                  fontSize: '0.9rem',
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: '2px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#6b7280',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary"
            style={{ justifyContent: 'center', padding: '12px', marginTop: '4px' }}
          >
            {loading ? t('login.authenticating') : <>{t('common.signIn')} <ArrowRight size={16} /></>}
          </button>
        </form>

        {/* Staff & Student Portal Login Assist */}
        <div
          style={{
            borderTop: '1px solid #e5e7eb',
            paddingTop: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#6b7280', textAlign: 'center' }}>
              {t('login.staffAssist')}
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => handleQuickFill('admin@greenview.com', 'Admin@123456')}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: '0.76rem', justifyContent: 'center' }}
              >
                System Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickFill('supervisor@greenview.com', 'Supervisor@123456')}
                className="btn btn-secondary"
                style={{ flex: 1, fontSize: '0.76rem', justifyContent: 'center' }}
              >
                Supervisor
              </button>
            </div>
          </div>

          <div
            style={{
              padding: '12px',
              borderRadius: '12px',
              background: '#eff6ff',
              border: '1px solid #dbeafe',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontSize: '0.76rem', fontWeight: 700, color: '#1d4ed8' }}>
              <GraduationCap size={15} /> {t('login.studentAssist')}
            </div>
            {studentAssist.length === 0 ? (
              <div style={{ fontSize: '0.74rem', color: '#475569', textAlign: 'center' }}>
                No registered students found yet.
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '7px' }}>
                {studentAssist.map((st) => (
                  <button
                    key={st.studentCode}
                    type="button"
                    onClick={() => {
                      const isDemoSeeded = st.studentCode === 'GV-2026-0001' || st.studentCode === 'GV-2026-0002';
                      handleQuickFill(st.email, isDemoSeeded ? 'Student@123456' : '');
                    }}
                    style={{
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #bfdbfe',
                      background: '#ffffff',
                      color: '#1e3a8a',
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                    }}
                  >
                    <span style={{ fontSize: '0.76rem', fontWeight: 700 }}>{st.fullName}</span>
                    <span style={{ fontSize: '0.66rem', color: '#2563eb' }}>
                      {st.studentCode} • {st.email}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
