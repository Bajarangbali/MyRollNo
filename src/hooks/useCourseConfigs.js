import {useState, useEffect} from 'react';
import {specService} from '../services/specService';
import {branchService} from '../services/branchService';
import {useAuth} from '../context/AuthContext';

const normalize = data =>
  Array.isArray(data)
    ? data.map(o => ({
        id:        String(o.config_id  || o.configId  || ''),
        label:     o.long_desc || o.longDesc || o.LongDesc || o.short_name || o.shortName || '',
        shortName: o.short_name || o.shortName || '',
      })).filter(o => o.id)
    : [];

/**
 * Fetches all course-related config options from the spec service.
 *
 * selectedCategoryId   — configId of selected EDUCATION_LEVEL  (triggers COURSE_NAME cascade)
 * selectedCourseNameId — configId of selected COURSE_NAME      (triggers COURSE_LEVEL cascade)
 */
const useCourseConfigs = (selectedCategoryId = null, selectedCourseNameId = null) => {
  const {orgId, branchId} = useAuth();
  const tenantId = orgId ? String(orgId) : '';

  const [branchTypeConfigId, setBranchTypeConfigId] = useState(null);
  const [categoryOptions,    setCategoryOptions]    = useState([]);
  const [courseNameOptions,  setCourseNameOptions]  = useState([]);
  const [courseLevelOptions, setCourseLevelOptions] = useState([]);
  const [formatOptions,      setFormatOptions]      = useState([]);
  const [languageOptions,    setLanguageOptions]    = useState([]);
  const [statusOptions,      setStatusOptions]      = useState([]);
  const [difficultyOptions,  setDifficultyOptions]  = useState([]);
  const [loading,            setLoading]            = useState(true);

  // ── Step 1: resolve branchType → BRANCH.TYPE configId ─────────────────────
  useEffect(() => {
    if (!branchId) return;
    branchService.getBranchProfile(branchId)
      .then(res => {
        const bt = res?.data?.branchType || res?.branchType;
        if (!bt) return;
        specService.fetchConfigOptions({configType: 'BRANCH.TYPE', tenantId: ''})
          .then(configs => {
            const match = Array.isArray(configs)
              ? configs.find(c =>
                  (c.shortName || c.short_name)?.toUpperCase() === bt.toUpperCase())
              : null;
            setBranchTypeConfigId(match?.configId || match?.config_id || null);
          });
      })
      .catch(() => {});
  }, [branchId]);

  // ── Step 2: global configs (no tenant, no cascading) ──────────────────────
  useEffect(() => {
    Promise.all([
      specService.fetchConfigOptions({configType: 'COURSE.FORMAT',      tenantId: ''}),
      specService.fetchConfigOptions({configType: 'COURSE.LANGUAGE',    tenantId: ''}),
      specService.fetchConfigOptions({configType: 'COURSE.STATUS',      tenantId: ''}),
      specService.fetchConfigOptions({configType: 'COURSE.DIFFICULTY',  tenantId: ''}),
    ]).then(([fmt, lang, status, diff]) => {
      setFormatOptions(normalize(fmt));
      setLanguageOptions(normalize(lang));
      setStatusOptions(normalize(status));
      setDifficultyOptions(normalize(diff));
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  // ── Step 3: EDUCATION_LEVEL (category) filtered by branchType ─────────────
  useEffect(() => {
    specService.fetchConfigOptions({
      configType:    'BRANCH.COURSE.EDUCATION_LEVEL',
      assoConfigCode: branchTypeConfigId ? String(branchTypeConfigId) : '',
      tenantId,
    }).then(data => setCategoryOptions(normalize(data))).catch(() => {});
  }, [branchTypeConfigId, tenantId]);

  // ── Step 4: COURSE_NAME cascades from selectedCategoryId ──────────────────
  useEffect(() => {
    if (!selectedCategoryId) { setCourseNameOptions([]); return; }
    specService.fetchConfigOptions({
      configType:    'BRANCH.COURSE.COURSE_NAME',
      assoConfigCode: String(selectedCategoryId),
      tenantId,
    }).then(data => setCourseNameOptions(normalize(data))).catch(() => {});
  }, [selectedCategoryId, tenantId]);

  // ── Step 5: COURSE_LEVEL cascades from selectedCourseNameId ───────────────
  useEffect(() => {
    if (!selectedCourseNameId) { setCourseLevelOptions([]); return; }
    specService.fetchConfigOptions({
      configType:    'BRANCH.COURSE.COURSE_LEVEL',
      assoConfigCode: String(selectedCourseNameId),
      tenantId,
    }).then(data => setCourseLevelOptions(normalize(data))).catch(() => {});
  }, [selectedCourseNameId, tenantId]);

  return {
    loading,
    categoryOptions,
    courseNameOptions,
    courseLevelOptions,
    formatOptions,
    languageOptions,
    statusOptions,
    difficultyOptions,
  };
};

export default useCourseConfigs;
