import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, ActivityIndicator } from 'react-native';
import axios from 'axios';

interface HomeScreenProps {
  user: any;
  token: string;
  onLogout: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ user, token, onLogout }) => {
  const [activeTab, setActiveTab] = useState<'room' | 'rent' | 'mess' | 'complaint'>('room');
  
  // Complaint form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('ELECTRICAL');
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');
  
  // Data states
  const [invoices, setInvoices] = useState<any[]>([]);

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      const res = await axios.get(`http://10.0.2.2:5000/api/v1/billing/student/${user.userId}/invoices`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInvoices(res.data);
    } catch (e) {
      console.log(e);
    }
  };

  const handleSubmitComplaint = async () => {
    setLoading(true);
    setMsg('');
    try {
      await axios.post('http://10.0.2.2:5000/api/v1/service-requests', {
        title,
        description,
        category,
        priority: 'MEDIUM'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setMsg('Service request submitted successfully!');
      setTitle('');
      setDescription('');
    } catch (err: any) {
      setMsg(err.response?.data?.message || 'Submission failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.name}>{user.firstName} {user.lastName}</Text>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutTxt}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Bed Assignment Quick Card */}
      <View style={styles.bedCard}>
        <Text style={styles.bedCardTitle}>Assigned Resident Bed</Text>
        <Text style={styles.bedCode}>BLD-A-01-101-A</Text>
        <View style={styles.bedMetaRow}>
          <Text style={styles.bedMeta}>Building Block A</Text>
          <Text style={styles.bedMeta}>Room 101 (AC Double)</Text>
          <Text style={styles.bedRent}>₹8,500 / month</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity onPress={() => setActiveTab('room')} style={[styles.tab, activeTab === 'room' && styles.activeTab]}>
          <Text style={[styles.tabTxt, activeTab === 'room' && styles.activeTabTxt]}>My Room</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setActiveTab('rent')} style={[styles.tab, activeTab === 'rent' && styles.activeTab]}>
          <Text style={[styles.tabTxt, activeTab === 'rent' && styles.activeTabTxt]}>Rent</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setActiveTab('mess')} style={[styles.tab, activeTab === 'mess' && styles.activeTab]}>
          <Text style={[styles.tabTxt, activeTab === 'mess' && styles.activeTabTxt]}>Mess</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setActiveTab('complaint')} style={[styles.tab, activeTab === 'complaint' && styles.activeTab]}>
          <Text style={[styles.tabTxt, activeTab === 'complaint' && styles.activeTabTxt]}>Complaints</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content}>
        {activeTab === 'room' && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Room Facilities & Specs</Text>
            <Text style={styles.itemTxt}>• Air Conditioned Split Unit</Text>
            <Text style={styles.itemTxt}>• Study Desk & Ergonomic Chair</Text>
            <Text style={styles.itemTxt}>• High Speed Campus Wi-Fi 6</Text>
            <Text style={styles.itemTxt}>• Attached Private Washroom</Text>
            <Text style={styles.itemTxt}>• 24/7 Power Backup & Security</Text>
          </View>
        )}

        {activeTab === 'rent' && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Rent Invoices & Payment History</Text>
            {invoices.length === 0 ? (
              <Text style={styles.itemTxt}>No billing invoices found.</Text>
            ) : (
              invoices.map((inv) => (
                <View key={inv.id} style={styles.invoiceItem}>
                  <View style={{ flexDir: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: '#fff', fontWeight: 'bold' }}>{inv.invoiceNumber}</Text>
                    <Text style={{ color: inv.status === 'PAID' ? '#34d399' : '#f87171', fontWeight: 'bold' }}>{inv.status}</Text>
                  </View>
                  <Text style={{ color: '#94a3b8', marginTop: 4 }}>Amount: ₹{inv.totalAmount} | Due: {new Date(inv.dueDate).toLocaleDateString()}</Text>
                </View>
              ))
            )}
          </View>
        )}

        {activeTab === 'mess' && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Today's Campus Mess Menu</Text>
            <Text style={styles.itemHead}>🍳 Breakfast (07:30 - 09:30 AM)</Text>
            <Text style={styles.itemTxt}>Aloo Paratha, Curd, Tea & Fresh Fruits</Text>

            <Text style={styles.itemHead}>🍲 Lunch (12:30 - 02:30 PM)</Text>
            <Text style={styles.itemTxt}>Shahi Paneer, Dal Tadka, Jeera Rice, Chapati & Salad</Text>

            <Text style={styles.itemHead}>☕ Snacks (05:00 - 06:00 PM)</Text>
            <Text style={styles.itemTxt}>Vegetable Samosa & Hot Coffee</Text>

            <Text style={styles.itemHead}>🍽️ Dinner (07:30 - 09:30 PM)</Text>
            <Text style={styles.itemTxt}>Malai Kofta, Mix Veg, Phulka & Gulab Jamun</Text>
          </View>
        )}

        {activeTab === 'complaint' && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Submit Maintenance Ticket</Text>

            {msg ? <Text style={{ color: '#60a5fa', marginBottom: 10 }}>{msg}</Text> : null}

            <Text style={styles.label}>Issue Title</Text>
            <TextInput style={styles.input} value={title} onChangeText={setTitle} placeholder="e.g. AC cooling issue" placeholderTextColor="#64748b" />

            <Text style={styles.label}>Detailed Description</Text>
            <TextInput style={[styles.input, { height: 70 }]} multiline value={description} onChangeText={setDescription} placeholder="Explain issue in detail" placeholderTextColor="#64748b" />

            <TouchableOpacity style={styles.btn} onPress={handleSubmitComplaint} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnTxt}>Submit Complaint</Text>}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0f172a', paddingTop: 40, paddingHorizontal: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greeting: { color: '#94a3b8', fontSize: 12 },
  name: { color: '#f8fafc', fontSize: 18, fontWeight: 'bold' },
  logoutBtn: { backgroundColor: '#334155', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 6 },
  logoutTxt: { color: '#f87171', fontSize: 12, fontWeight: '600' },
  bedCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, borderLeftWidth: 4, borderLeftColor: '#3b82f6', marginBottom: 16 },
  bedCardTitle: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  bedCode: { color: '#f8fafc', fontSize: 20, fontWeight: 'bold', marginVertical: 4 },
  bedMetaRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  bedMeta: { color: '#64748b', fontSize: 11 },
  bedRent: { color: '#34d399', fontSize: 12, fontWeight: 'bold' },
  tabsRow: { flexDirection: 'row', marginBottom: 16 },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center', backgroundColor: '#1e293b', marginRight: 6, borderRadius: 8 },
  activeTab: { backgroundColor: '#3b82f6' },
  tabTxt: { color: '#94a3b8', fontSize: 12, fontWeight: '600' },
  activeTabTxt: { color: '#ffffff' },
  content: { flex: 1 },
  sectionCard: { backgroundColor: '#1e293b', borderRadius: 12, padding: 16, marginBottom: 20 },
  sectionTitle: { color: '#f8fafc', fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
  itemHead: { color: '#60a5fa', fontSize: 13, fontWeight: 'bold', marginTop: 8 },
  itemTxt: { color: '#cbd5e1', fontSize: 13, marginVertical: 4 },
  invoiceItem: { backgroundColor: '#0f172a', padding: 12, borderRadius: 8, marginBottom: 8 },
  label: { color: '#94a3b8', fontSize: 12, marginTop: 8, marginBottom: 4 },
  input: { backgroundColor: '#0f172a', borderRadius: 8, padding: 10, color: '#fff', borderWidth: 1, borderColor: '#334155' },
  btn: { backgroundColor: '#3b82f6', borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 14 },
  btnTxt: { color: '#fff', fontWeight: 'bold' },
});
