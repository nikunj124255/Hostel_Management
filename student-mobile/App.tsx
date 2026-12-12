import React, { useState } from 'react';
import { SafeAreaView, StatusBar, StyleSheet } from 'react-native';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string>('');

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      {!user ? (
        <LoginScreen onLoginSuccess={(u, t) => { setUser(u); setToken(t); }} />
      ) : (
        <HomeScreen user={user} token={token} onLogout={() => { setUser(null); setToken(''); }} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
});
