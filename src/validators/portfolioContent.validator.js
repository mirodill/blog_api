const CONTACT_ICONS = new Set(['mail', 'phone', 'location']);
const SOCIAL_ICONS = new Set(['github', 'linkedin', 'telegram', 'youtube', 'instagram', 'email', 'link']);
const EDUCATION_TYPES = new Set(['education', 'course', 'certificate']);

const invalid = (message) => Object.assign(new Error(message), { statusCode: 400 });
const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const readString = (value, label, maxLength = 4000) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw invalid(`${label} must be a non-empty string of at most ${maxLength} characters.`);
  }
  return value.trim();
};

const readUrl = (value, label, protocols) => {
  const url = readString(value, label, 2048);
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw invalid(`${label} must be a valid URL.`);
  }
  if (!protocols.includes(parsed.protocol)) throw invalid(`${label} uses an unsupported URL scheme.`);
  return url;
};

const readOptionalUrl = (value, label, protocols) => {
  if (value === undefined || value === null || value === '') return '';
  return readUrl(value, label, protocols);
};

const readOptionalString = (value, label, maxLength) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') {
    throw invalid(`${label} must be a string of at most ${maxLength} characters.`);
  }
  const normalized = value.trim();
  if (normalized.length > maxLength) {
    throw invalid(`${label} must be a string of at most ${maxLength} characters.`);
  }
  return normalized;
};

const readOptionalDate = (value, label) => {
  const date = readOptionalString(value, label, 10);
  if (!date) return '';
  const parsedDate = new Date(`${date}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(parsedDate.getTime())
    || parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw invalid(`${label} must be a valid date in YYYY-MM-DD format.`);
  }
  return date;
};

const readOptionalYear = (value, label) => {
  if (value === undefined || value === null || value === '') return '';
  const year = typeof value === 'number' ? String(value) : readOptionalString(value, label, 4);
  if (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > 2150) {
    throw invalid(`${label} must be a year between 1900 and 2150.`);
  }
  return Number(year);
};

const readOptionalStoragePath = (value, label, allowedPrefixes) => {
  const storagePath = readOptionalString(value, label, 500);
  if (
    storagePath
    && (
      !allowedPrefixes.some((prefix) => storagePath.startsWith(prefix))
      || storagePath.split('/').some((part) => !part || part === '.' || part === '..')
      || storagePath.includes('\\')
    )
  ) {
    throw invalid(`${label} is invalid.`);
  }
  return storagePath;
};

const readEducationType = (value, label) => {
  if (value === undefined || value === null || value === '') return 'education';
  if (value === 'school' || value === 'university' || value === 'other') return 'education';
  if (typeof value !== 'string' || !EDUCATION_TYPES.has(value)) {
    throw invalid(`${label} must be one of: education, course, certificate.`);
  }
  return value;
};

const readArray = (value, label, maxItems) => {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw invalid(`${label} must be an array with at most ${maxItems} items.`);
  }
  return value;
};

const readId = (record, label) => readString(record.id, `${label} id`, 100);

const readUniqueRecords = (items, label, maxItems, mapper) => {
  const ids = new Set();
  return readArray(items, label, maxItems).map((item, index) => {
    if (!isRecord(item)) throw invalid(`${label}[${index}] must be an object.`);
    const mapped = mapper(item, index);
    if (ids.has(mapped.id)) throw invalid(`${label} ids must be unique.`);
    ids.add(mapped.id);
    return mapped;
  });
};

export const validatePortfolioContent = (value) => {
  if (!isRecord(value) || !isRecord(value.profile)) {
    throw invalid('Portfolio content must include a profile object.');
  }

  const profile = {
    name: readString(value.profile.name, 'profile.name', 200),
    title: readString(value.profile.title, 'profile.title', 200),
    tagline: readString(value.profile.tagline, 'profile.tagline', 500),
    about: readArray(value.profile.about, 'profile.about', 20)
      .map((paragraph, index) => readString(paragraph, `profile.about[${index}]`)),
    cv_url: readOptionalUrl(value.profile.cv_url, 'profile.cv_url', ['http:', 'https:']),
    cv_storage_path: readOptionalStoragePath(value.profile.cv_storage_path, 'profile.cv_storage_path', [
      'documents/cv/',
      'local/documents/cv/'
    ])
  };

  const education = readUniqueRecords(value.education, 'education', 50, (item, index) => {
    const startDate = readOptionalDate(item.start_date, `education[${index}].start_date`);
    const endDate = readOptionalDate(item.end_date, `education[${index}].end_date`);
    const startYear = readOptionalYear(item.start_year, `education[${index}].start_year`);
    const endYear = readOptionalYear(item.end_year, `education[${index}].end_year`);
    if (startDate && endDate && endDate < startDate) {
      throw invalid(`education[${index}].end_date must not be earlier than start_date.`);
    }
    if (startYear && endYear && endYear < startYear) {
      throw invalid(`education[${index}].end_year must not be earlier than start_year.`);
    }

    return {
      id: readId(item, `education[${index}]`),
      degree: readString(item.degree, `education[${index}].degree`, 200),
      education_type: readEducationType(item.education_type, `education[${index}].education_type`),
      institution: readString(item.institution, `education[${index}].institution`, 200),
      institution_url: readOptionalUrl(item.institution_url, `education[${index}].institution_url`, ['http:', 'https:']),
      institution_logo_url: readOptionalUrl(item.institution_logo_url, `education[${index}].institution_logo_url`, ['http:', 'https:']),
      faculty: readOptionalString(item.faculty, `education[${index}].faculty`, 200),
      start_date: startDate,
      end_date: endDate,
      start_year: startYear,
      end_year: endYear,
      period: readOptionalString(item.period, `education[${index}].period`, 100),
      study_duration: readOptionalString(item.study_duration, `education[${index}].study_duration`, 100),
      status: readString(item.status, `education[${index}].status`, 100),
      gpa: readOptionalString(item.gpa, `education[${index}].gpa`, 50),
      description: readString(item.description, `education[${index}].description`),
      certificate_url: readOptionalUrl(item.certificate_url, `education[${index}].certificate_url`, ['http:', 'https:']),
      certificate_file_url: readOptionalUrl(item.certificate_file_url, `education[${index}].certificate_file_url`, ['http:', 'https:']),
      certificate_storage_path: readOptionalStoragePath(item.certificate_storage_path, `education[${index}].certificate_storage_path`, [
        'documents/certificates/',
        'local/documents/certificates/'
      ]),
      skills: readArray(item.skills, `education[${index}].skills`, 100)
        .map((skill, skillIndex) => readString(skill, `education[${index}].skills[${skillIndex}]`, 100)),
      learning_skills: readArray(item.learning_skills ?? [], `education[${index}].learning_skills`, 100)
        .map((skill, skillIndex) => readString(skill, `education[${index}].learning_skills[${skillIndex}]`, 100))
    };
  });

  const skills = readUniqueRecords(value.skills, 'skills', 50, (category, index) => ({
    id: readId(category, `skills[${index}]`),
    title: readString(category.title, `skills[${index}].title`, 200),
    description: readString(category.description, `skills[${index}].description`),
    skills: readArray(category.skills, `skills[${index}].skills`, 100).map((skill, skillIndex) => {
      if (!isRecord(skill)) throw invalid(`skills[${index}].skills[${skillIndex}] must be an object.`);
      return {
        name: readString(skill.name, `skills[${index}].skills[${skillIndex}].name`, 100),
        level: readString(skill.level, `skills[${index}].skills[${skillIndex}].level`, 100)
      };
    })
  }));

  const contactInfo = readUniqueRecords(value.contactInfo, 'contactInfo', 30, (item, index) => {
    if (!CONTACT_ICONS.has(item.icon)) throw invalid(`contactInfo[${index}].icon is unsupported.`);
    return {
      id: readId(item, `contactInfo[${index}]`),
      icon: item.icon,
      label: readString(item.label, `contactInfo[${index}].label`, 100),
      value: readString(item.value, `contactInfo[${index}].value`, 500),
      href: readUrl(item.href, `contactInfo[${index}].href`, ['http:', 'https:', 'mailto:', 'tel:'])
    };
  });

  const socialLinks = readUniqueRecords(value.socialLinks, 'socialLinks', 50, (item, index) => {
    if (!SOCIAL_ICONS.has(item.icon)) throw invalid(`socialLinks[${index}].icon is unsupported.`);
    if (typeof item.isExternal !== 'boolean') throw invalid(`socialLinks[${index}].isExternal must be a boolean.`);
    return {
      id: readId(item, `socialLinks[${index}]`),
      name: readString(item.name, `socialLinks[${index}].name`, 100),
      icon: item.icon,
      url: readUrl(item.url, `socialLinks[${index}].url`, ['http:', 'https:', 'mailto:']),
      isExternal: item.isExternal
    };
  });

  return { profile, education, skills, contactInfo, socialLinks };
};
