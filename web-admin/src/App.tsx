import React, { useState, useEffect } from 'react';
import { api } from './services/api';
import { UserProfile, Building, BuildingMap, OccupancyStats, BillingSummary } from './types';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { InteractiveMap } from './components/InteractiveMap';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { BuildingsPage } from './pages/BuildingsPage';
import { AllocationsPage } from './pages/AllocationsPage';
import { BillingPage } from './pages/BillingPage';
import { ComplaintsPage } from './pages/ComplaintsPage';
import { MessMenuPage } from './pages/MessMenuPage';
import {
  StudentsPage,
  VisitorManagementPage,
  LeaveManagementPage,
  ReportsAnalyticsPage,
  SettingsRolesPage,
  StudentPortalPage,
  StudentPortalManagerPage,
  LaundryFacilityPage,
} from './pages/OperationsPages';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [allocationIntent, setAllocationIntent] = useState<{
    buildingId: string;
    action: 'assign' | 'transfer' | 'vacate';
    nonce: number;
  } | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<string>('');
  
  const [buildingMap, setBuildingMap] = useState<BuildingMap | null>(null);
  const [overallStats, setOverallStats] = useState<OccupancyStats | null>(null);
  const [billingSummary, setBillingSummary] = useState<BillingSummary | null>(null);
  const [pendingPortalCount, setPendingPortalCount] = useState<number>(0);
  const [pendingLaundryCount, setPendingLaundryCount] = useState<number>(0);

  useEffect(() => {
    if (user && user.role !== 'STUDENT' && user.role !== 'MESS_INCHARGE') {
      fetchInitialData();
    }
  }, [user]);

  useEffect(() => {
    if (user && selectedBuildingId) {
      fetchBuildingMap(selectedBuildingId);
    }
  }, [selectedBuildingId]);

  const fetchInitialData = async () => {
    try {
      // 1. Fetch Buildings (10 Boys + 10 Girls + Main Office)
      const bldRes = await api.get<Building[]>('/infrastructure/buildings');
      const allBuildings = bldRes.data || [];
      setBuildings(allBuildings);
      if (allBuildings.length > 0 && !selectedBuildingId) {
        setSelectedBuildingId(allBuildings[0].id);
      }

      // 2. Fetch Overall Occupancy
      const statsRes = await api.get<OccupancyStats>('/infrastructure/occupancy');
      setOverallStats(statsRes.data);

      // 3. Fetch Billing Summary
      const summaryRes = await api.get<BillingSummary>('/billing/summary');
      setBillingSummary(summaryRes.data);

      // 4. Fetch pending student portal requests count (Admin only)
      if (user?.role === 'ADMIN') {
        const portalRes = await api.get<Array<{ portalRequestStatus?: string }>>('/auth/student-portal');
        const pendingCount = (portalRes.data || []).filter((p) => p.portalRequestStatus === 'PENDING').length;
        setPendingPortalCount(pendingCount);
      }

      // 5. Fetch active student laundry pickup requests count
      if (user?.role === 'ADMIN' || user?.role === 'SUPERVISOR' || user?.role === 'WARDEN') {
        try {
          const laundryRes = await api.get<Array<{ status?: string }>>('/laundry/pickups');
          const activeLaundry = (laundryRes.data || []).filter(
            (p) => p.status !== 'DELIVERED' && p.status !== 'COMPLETED'
          ).length;
          setPendingLaundryCount(activeLaundry);
        } catch {
          // ignore if unavailable
        }
      }
    } catch (err) {
      console.error('Failed to load initial ops data:', err);
    }
  };

  const fetchBuildingMap = async (bldId: string) => {
    try {
      const mapRes = await api.get<BuildingMap>(`/infrastructure/buildings/${bldId}/map`);
      setBuildingMap(mapRes.data);
    } catch (err) {
      console.error('Failed to load building map:', err);
    }
  };

  const handleUpdateBedStatus = async (bedId: string, status: string) => {
    try {
      await api.put(`/infrastructure/beds/${bedId}/status`, { status });
      if (selectedBuildingId) {
        fetchBuildingMap(selectedBuildingId);
      }
      fetchInitialData();
    } catch (err) {
      console.error('Failed to update bed status:', err);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setUser(null);
  };

  if (!user) {
    return <LoginPage onLoginSuccess={(auth) => setUser(auth.user)} />;
  }

  if (user.role === 'STUDENT') {
    return <StudentPortalPage onLogout={handleLogout} />;
  }

  return (
    <div style={{ height: '100vh', overflow: 'hidden', display: 'flex' }}>
      <Sidebar
        activeTab={activeTab}
        userRole={user.role}
        onSelectTab={setActiveTab}
        pendingPortalCount={pendingPortalCount}
        pendingLaundryCount={pendingLaundryCount}
      />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100vh', overflow: 'hidden' }}>
        <Navbar
          user={user}
          activeTab={activeTab}
          buildings={buildings}
          selectedBuildingId={selectedBuildingId}
          onSelectBuilding={setSelectedBuildingId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onLogout={handleLogout}
          pendingPortalCount={pendingPortalCount}
          onOpenStudentPortal={() => setActiveTab('student-portal')}
        />

        <main
          style={{
            flex: 1,
            padding: '28px 32px',
            overflowY: 'auto',
            background: '#f4f7fb',
          }}
        >
          {activeTab === 'dashboard' && (
            <DashboardPage
              stats={overallStats}
              billingSummary={billingSummary}
              onNavigateTab={setActiveTab}
              onRefreshData={fetchInitialData}
              onNavigateToAllocation={(bldId) => {
                setSelectedBuildingId(bldId);
                setAllocationIntent({ buildingId: bldId, action: 'assign', nonce: Date.now() });
                setActiveTab('allocations');
              }}
            />
          )}

          {activeTab === 'map' && (
            <InteractiveMap
              buildings={buildings}
              selectedBuildingId={selectedBuildingId}
              onSelectBuilding={setSelectedBuildingId}
              mapData={buildingMap}
              onUpdateBedStatus={handleUpdateBedStatus}
            />
          )}

          {activeTab === 'buildings' && (
            <BuildingsPage
              buildings={buildings}
              searchQuery={searchQuery}
              onRefreshData={fetchInitialData}
              onOpenBuildingMap={(bldId) => {
                setSelectedBuildingId(bldId);
                setActiveTab('map');
              }}
              onRunBuildingCommand={(bldId, action) => {
                setSelectedBuildingId(bldId);
                setAllocationIntent({ buildingId: bldId, action, nonce: Date.now() });
                setActiveTab('allocations');
              }}
            />
          )}

          {activeTab === 'allocations' && (
            <AllocationsPage
              buildings={buildings}
              initialIntent={allocationIntent}
              onRefreshData={fetchInitialData}
            />
          )}

          {activeTab === 'students' && (
            <StudentsPage
              buildings={buildings}
              userRole={user.role}
              onGoToAllocations={() => setActiveTab('allocations')}
            />
          )}

          {activeTab === 'student-portal' && (
            <StudentPortalManagerPage buildings={buildings} onDecisionComplete={fetchInitialData} />
          )}

          {activeTab === 'mess' && <MessMenuPage readOnly={user.role !== 'SUPERVISOR'} />}

          {activeTab === 'laundry' && (
            <LaundryFacilityPage readOnly={user.role !== 'ADMIN'} onPickupsUpdated={fetchInitialData} />
          )}

          {activeTab === 'billing' && (
            <BillingPage summary={billingSummary} onRefreshData={fetchInitialData} />
          )}

          {activeTab === 'complaints' && (
            <ComplaintsPage selectedBuildingId={selectedBuildingId} />
          )}

          {activeTab === 'visitors' && <VisitorManagementPage />}

          {activeTab === 'leaves' && <LeaveManagementPage />}

          {activeTab === 'reports' && (
            <ReportsAnalyticsPage
              buildings={buildings}
              stats={overallStats}
              billingSummary={billingSummary}
            />
          )}

          {activeTab === 'settings' && <SettingsRolesPage user={user} buildings={buildings} />}
        </main>
      </div>
    </div>
  );
}

export default App;
