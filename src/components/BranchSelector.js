import React, {useState, useEffect} from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  Modal, FlatList,
} from 'react-native';
import {branchService} from '../services/branchService';

const BranchSelector = ({orgId, selectedBranchId, onChange, allowAll = true, onFirstBranchLoaded, onNoBranches, filterBranchIds}) => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!orgId) return;
    branchService.searchBranches(orgId)
      .then(res => {
        let list = [];
        if (Array.isArray(res)) list = res;
        else if (Array.isArray(res?.data)) list = res.data;
        else if (Array.isArray(res?.content)) list = res.content;
        else if (Array.isArray(res?.body?.data)) list = res.body.data;
        else if (Array.isArray(res?.body)) list = res.body;

        // Filter to only branches the user is enrolled in (if provided)
        if (filterBranchIds && filterBranchIds.length > 0) {
          list = list.filter(b => filterBranchIds.includes(b.branchId || b.id));
        }

        setBranches(list);
        if (list.length > 0 && onFirstBranchLoaded) {
          onFirstBranchLoaded(list[0].branchId || list[0].id);
        } else if (list.length === 0 && onNoBranches) {
          onNoBranches();
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orgId]);

  const selectedBranch = branches.find(b => (b.branchId || b.id) === selectedBranchId);
  const selectedLabel = selectedBranch
    ? (selectedBranch.branchName || selectedBranch.name || 'Branch')
    : 'All Branches';

  const items = [
    ...(allowAll ? [{id: null, name: 'All Branches'}] : []),
    ...branches.map(b => ({
    id: b.branchId || b.id,
    name: b.branchName || b.name || `Branch ${b.branchId || b.id}`,
  }))];

  if (loading) {
    return (
      <View style={styles.wrapper}>
        <ActivityIndicator size="small" color="#0f4c75" style={{marginRight: 8}} />
        <Text style={styles.loadingText}>Loading branches...</Text>
      </View>
    );
  }

  if (!branches.length) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>Branch</Text>
      <TouchableOpacity style={styles.dropdown} onPress={() => setOpen(true)} activeOpacity={0.7}>
        <Text style={styles.dropdownText} numberOfLines={1}>{selectedLabel}</Text>
        <Text style={styles.dropdownArrow}>▾</Text>
      </TouchableOpacity>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Select Branch</Text>
            <FlatList
              data={items}
              keyExtractor={item => String(item.id ?? 'all')}
              renderItem={({item}) => {
                const active = item.id === selectedBranchId;
                return (
                  <TouchableOpacity
                    style={[styles.option, active && styles.optionActive]}
                    onPress={() => {
                      onChange(item.id);
                      setOpen(false);
                    }}>
                    <Text style={[styles.optionText, active && styles.optionTextActive]}>
                      {item.name}
                    </Text>
                    {active && <Text style={styles.optionCheck}>✓</Text>}
                  </TouchableOpacity>
                );
              }}
              ItemSeparatorComponent={() => <View style={styles.sep} />}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  label: {fontSize: 13, fontWeight: '600', color: '#64748b', minWidth: 48},
  loadingText: {fontSize: 13, color: '#64748b'},
  dropdown: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dropdownText: {flex: 1, fontSize: 14, fontWeight: '600', color: '#0f4c75'},
  dropdownArrow: {fontSize: 12, color: '#64748b', marginLeft: 6},
  // Modal sheet
  overlay: {flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end'},
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '60%',
    paddingBottom: 8,
  },
  sheetHandle: {width: 40, height: 4, backgroundColor: '#e2e8f0', borderRadius: 2, alignSelf: 'center', marginTop: 10, marginBottom: 4},
  sheetTitle: {fontSize: 15, fontWeight: '700', color: '#1e293b', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#f1f5f9'},
  option: {flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14},
  optionActive: {backgroundColor: '#f0f9ff'},
  optionText: {flex: 1, fontSize: 14, color: '#1e293b', fontWeight: '500'},
  optionTextActive: {color: '#0f4c75', fontWeight: '700'},
  optionCheck: {fontSize: 16, color: '#0f4c75', fontWeight: '700'},
  sep: {height: 1, backgroundColor: '#f8fafc', marginHorizontal: 16},
});

export default BranchSelector;
