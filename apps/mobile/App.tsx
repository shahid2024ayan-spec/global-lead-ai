import React from 'react';
import { SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';

const modules = [
  ['Daily discovery', 'Find newly published client opportunities on a schedule.'],
  ['AI lead intelligence', 'Prioritize opportunities with evidence and confidence.'],
  ['Lead workspace', 'Save prospects, track follow-ups and manage your pipeline.'],
  ['Notifications', 'Get notified about genuinely new matching opportunities.'],
];

export default function App() {
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.eyebrow}>GLOBALLEAD AI</Text>
        <Text style={styles.title}>Find your next client.</Text>
        <Text style={styles.subtitle}>Your global opportunity workspace.</Text>
        <View style={styles.searchCard}>
          <Text style={styles.label}>YOUR SERVICE</Text>
          <Text style={styles.placeholder}>e.g. Web Developer, Graphic Designer</Text>
          <Text style={styles.action}>Discovery workspace is being connected</Text>
        </View>
        <Text style={styles.section}>Platform modules</Text>
        {modules.map(([title, description]) => (
          <View key={title} style={styles.card}>
            <Text style={styles.cardTitle}>{title}</Text>
            <Text style={styles.cardText}>{description}</Text>
          </View>
        ))}
        <Text style={styles.footer}>Native app foundation · API integrations are configured separately.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#090d18' },
  container: { padding: 24, paddingTop: 36, gap: 14 },
  eyebrow: { color: '#77e0bd', fontSize: 12, fontWeight: '800', letterSpacing: 2 },
  title: { color: '#f7f8fc', fontSize: 34, lineHeight: 40, fontWeight: '800', marginTop: 8 },
  subtitle: { color: '#a8b1c5', fontSize: 15, marginBottom: 18 },
  searchCard: { backgroundColor: '#151d2e', borderColor: '#2b3850', borderWidth: 1, borderRadius: 20, padding: 18, gap: 12 },
  label: { color: '#8e9bb3', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  placeholder: { color: '#d6dbea', fontSize: 15 },
  action: { color: '#77e0bd', fontSize: 13, fontWeight: '700', marginTop: 8 },
  section: { color: '#f7f8fc', fontSize: 18, fontWeight: '800', marginTop: 12 },
  card: { backgroundColor: '#111827', borderColor: '#263248', borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  cardTitle: { color: '#f7f8fc', fontSize: 16, fontWeight: '700' },
  cardText: { color: '#a8b1c5', fontSize: 13, lineHeight: 19 },
  footer: { color: '#77839a', fontSize: 11, marginTop: 16, lineHeight: 16 },
});
