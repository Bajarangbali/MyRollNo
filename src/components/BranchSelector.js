import React, {useState, useEffect} from 'react';
import {View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator} from 'react-native';
import {branchService} from '../services/branchService';

const BranchSelector = ({orgId, selectedBranchId, onChange}) => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orgId) return;
    branchService.searchBranches(orgId)
      .then(res => {
        // res is the API response body (res.data from axios)
        // Handle: plain array, {data:[]}, {content:[]}, {body:{data:[]}}
        let list = [];
        if (Array.isArray(res)) {
          list = res;
        } else if (Array.isArray(res?.data)) {
          list = res.data;
        } else if (Array.isArray(res?.content)) {
          list = res.content;
        } else if (Array.isArray(res?.body?.data)) {
          list = res.body.data;
        } else if (Array.isArray(res?.body)) {
          list = res.body;
        }
        setBranches(list);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orgId]);

  if (loading) {
    return (
      <View style={styles.loadingRow}>
        <ActivityIndicator size="small" color="#0f4c75" />
        <Text style={styles.loadingText}>Loading branches...</Text>
      </View>
    );
  }

  if (!branches.length) return null;

  return (
    <View style={styles.wrapper}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <TouchableOpacity
          style={[styles.chip, !selectedBranchId && styles.chipActive]}
          onPress={() => onChange(null)}>
          <Text style={[styles.chipText, !selectedBranchId && styles.chipTextActive]}>All Branches</Text>
        </TouchableOpacity>
        {branches.map(b => {
          const id = b.branchId || b.id;
          const name = b.branchName || b.name || `Branch ${id}`;
          const active = selectedBranchId === id;
          return (
            <TouchableOpacity
              key={String(id)}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange(id)}>
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e2e8f0'},
  scroll: {paddingHorizontal: 12, paddingVertical: 10, gap: 8},
  chip: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#f1f5f9', borderWidth: 1, borderColor: '#e2e8f0'},
  chipActive: {backgroundColor: '#0f4c75', borderColor: '#0f4c75'},
  chipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextActive: {color: '#fff', fontWeight: '700'},
  loadingRow: {flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8, backgroundColor: '#fff'},
  loadingText: {fontSize: 13, color: '#64748b'},
});

export default BranchSelector;
