import React, {useState, useEffect} from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, RefreshControl,
} from 'react-native';
import {useAuth} from '../../context/AuthContext';
import {branchService} from '../../services/branchService';

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

const TYPE_COLORS = {
  Public:   {bg: '#dbeafe', text: '#1d4ed8'},
  Religious:{bg: '#fce7f3', text: '#9d174d'},
  National: {bg: '#dcfce7', text: '#15803d'},
  Academic: {bg: '#fef9c3', text: '#92400e'},
  Other:    {bg: '#f1f5f9', text: '#475569'},
};

function parseDateParts(date) {
  if (!date) return null;
  if (Array.isArray(date) && date.length >= 3) {
    return {year: date[0], month: date[1], day: date[2]};
  }
  if (typeof date === 'string') {
    const s = date.split('T')[0].split('-');
    if (s.length === 3) return {year: Number(s[0]), month: Number(s[1]), day: Number(s[2])};
  }
  return null;
}

function getDayNum(date) {
  const p = parseDateParts(date);
  return p ? String(p.day).padStart(2, '0') : '—';
}

function getMonthShort(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  const m = p.month - 1;
  return (m >= 0 && m < 12) ? MONTHS[m] : '';
}

function getDayOfWeek(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  try {
    return DAYS[new Date(p.year, p.month - 1, p.day).getDay()] || '';
  } catch { return ''; }
}

function formatDate(date) {
  const p = parseDateParts(date);
  if (!p) return '—';
  return `${String(p.day).padStart(2,'0')}/${String(p.month).padStart(2,'0')}/${p.year}`;
}

function dateToSortKey(date) {
  const p = parseDateParts(date);
  if (!p) return '';
  return `${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}`;
}

const HOLIDAY_TYPES = ['Public', 'Religious', 'National', 'Academic', 'Other'];

const StaffHolidayScreen = () => {
  const {branchId} = useAuth();
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filterType, setFilterType] = useState('All');

  useEffect(() => {
    if (branchId) {
      load();
    } else {
      setLoading(false);
    }
  }, [branchId]);

  const load = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      const data = await branchService.getAllHolidays(branchId);
      const list = Array.isArray(data) ? data : (data?.content || []);
      setHolidays(list);
    } catch (e) {
      setError(e.message || 'Failed to load holidays');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#0f4c75" /></View>;
  }

  if (!branchId) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>No branch assigned to your account</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity style={styles.retryBtn} onPress={() => load()}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const filtered = filterType === 'All'
    ? holidays
    : holidays.filter(h => h.holidayType === filterType);

  const sorted = filtered.slice().sort((a, b) => {
    const ka = dateToSortKey(a.holidayDate);
    const kb = dateToSortKey(b.holidayDate);
    if (!ka) return 1;
    if (!kb) return -1;
    return ka < kb ? -1 : 1;
  });

  // Upcoming holidays (today or future)
  const todayKey = (() => {
    const t = new Date();
    const mm = String(t.getMonth() + 1).padStart(2, '0');
    const dd = String(t.getDate()).padStart(2, '0');
    return `${t.getFullYear()}-${mm}-${dd}`;
  })();

  const upcomingCount = holidays.filter(h => dateToSortKey(h.holidayDate) >= todayKey).length;

  return (
    <View style={styles.container}>
      {/* Summary */}
      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryNum}>{holidays.length}</Text>
          <Text style={styles.summaryLabel}>Total</Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryCardAccent]}>
          <Text style={[styles.summaryNum, {color: '#16a34a'}]}>{upcomingCount}</Text>
          <Text style={styles.summaryLabel}>Upcoming</Text>
        </View>
      </View>

      {/* Type filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterContainer}>
        {['All'].concat(HOLIDAY_TYPES).map(t => (
          <TouchableOpacity
            key={t}
            style={filterType === t ? styles.chipActive : styles.chip}
            onPress={() => setFilterType(t)}>
            <Text style={filterType === t ? styles.chipTextActive : styles.chipText}>{t}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.countText}>{sorted.length} holiday{sorted.length !== 1 ? 's' : ''}</Text>

      <FlatList
        data={sorted}
        keyExtractor={(item, i) => String(item.holidayId || item.id || i)}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={['#0f4c75']} />
        }
        renderItem={({item}) => {
          const tc = TYPE_COLORS[item.holidayType] || TYPE_COLORS.Other;
          const sortKey = dateToSortKey(item.holidayDate);
          const isPast = sortKey && sortKey < todayKey;
          return (
            <View style={[styles.card, isPast && styles.cardPast]}>
              <View style={styles.cardLeft}>
                <Text style={[styles.dateDay, isPast && styles.textPast]}>{getDayNum(item.holidayDate)}</Text>
                <Text style={[styles.dateMonth, isPast && styles.textPast]}>{getMonthShort(item.holidayDate)}</Text>
                <Text style={styles.dateDow}>{getDayOfWeek(item.holidayDate)}</Text>
              </View>
              <View style={styles.cardRight}>
                <View style={styles.cardTitleRow}>
                  <Text style={[styles.holidayName, isPast && styles.textPast]} numberOfLines={1}>
                    {item.holidayName || '—'}
                  </Text>
                  <View style={[styles.typeBadge, {backgroundColor: tc.bg}]}>
                    <Text style={[styles.typeText, {color: tc.text}]}>{item.holidayType || ''}</Text>
                  </View>
                </View>
                {item.region ? <Text style={styles.metaText}>Region: {item.region}</Text> : null}
                {item.recurringFrequency && item.recurringFrequency !== 'None'
                  ? <Text style={styles.metaText}>Repeats: {item.recurringFrequency}</Text>
                  : null}
                {item.notes ? <Text style={styles.notesText} numberOfLines={2}>{item.notes}</Text> : null}
                <Text style={styles.dateFullText}>{formatDate(item.holidayDate)}</Text>
                {isPast && <Text style={styles.pastLabel}>Past</Text>}
              </View>
            </View>
          );
        }}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🎉</Text>
            <Text style={styles.emptyText}>No holidays found</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {flex: 1, backgroundColor: '#f0f4f8'},
  center: {flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24},
  errorText: {fontSize: 15, color: '#dc2626', textAlign: 'center', marginBottom: 16},
  retryBtn: {backgroundColor: '#0f4c75', borderRadius: 8, paddingHorizontal: 24, paddingVertical: 10},
  retryBtnText: {color: '#fff', fontWeight: '700'},
  summaryRow: {flexDirection: 'row', padding: 16, paddingBottom: 0},
  summaryCard: {flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, alignItems: 'center', marginRight: 8, shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2},
  summaryCardAccent: {marginRight: 0, marginLeft: 0},
  summaryNum: {fontSize: 28, fontWeight: '800', color: '#0f4c75'},
  summaryLabel: {fontSize: 12, color: '#64748b', marginTop: 2},
  filterScroll: {flexGrow: 0, paddingTop: 12},
  filterContainer: {paddingHorizontal: 16, paddingBottom: 4},
  countText: {fontSize: 12, color: '#94a3b8', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 4},
  listContent: {paddingHorizontal: 16, paddingBottom: 40},
  card: {backgroundColor: '#fff', borderRadius: 12, marginBottom: 10, flexDirection: 'row', shadowColor: '#000', shadowOffset: {width: 0, height: 1}, shadowOpacity: 0.05, shadowRadius: 3, elevation: 2, overflow: 'hidden'},
  cardPast: {opacity: 0.6},
  cardLeft: {width: 58, backgroundColor: '#f0f4f8', alignItems: 'center', justifyContent: 'center', padding: 8},
  dateDay: {fontSize: 22, fontWeight: '800', color: '#0f4c75'},
  dateMonth: {fontSize: 10, color: '#64748b', fontWeight: '600', textTransform: 'uppercase'},
  dateDow: {fontSize: 10, color: '#94a3b8'},
  textPast: {color: '#94a3b8'},
  cardRight: {flex: 1, padding: 12},
  cardTitleRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4},
  holidayName: {fontSize: 14, fontWeight: '700', color: '#1e293b', flex: 1, marginRight: 8},
  typeBadge: {paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8},
  typeText: {fontSize: 10, fontWeight: '700'},
  metaText: {fontSize: 12, color: '#64748b', marginTop: 2},
  notesText: {fontSize: 12, color: '#94a3b8', marginTop: 2, fontStyle: 'italic'},
  dateFullText: {fontSize: 11, color: '#94a3b8', marginTop: 4},
  pastLabel: {fontSize: 10, color: '#94a3b8', fontWeight: '600', marginTop: 2},
  emptyContainer: {alignItems: 'center', paddingTop: 60},
  emptyIcon: {fontSize: 48, marginBottom: 12},
  emptyText: {fontSize: 16, color: '#94a3b8'},
  chip: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', marginRight: 8},
  chipActive: {paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, backgroundColor: '#0f4c75', borderWidth: 1, borderColor: '#0f4c75', marginRight: 8},
  chipText: {fontSize: 13, color: '#475569', fontWeight: '500'},
  chipTextActive: {fontSize: 13, color: '#fff', fontWeight: '700'},
});

export default StaffHolidayScreen;
