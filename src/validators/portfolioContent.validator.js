const CONTACT_ICONS = new Set(['mail', 'phone', 'location']);
const SOCIAL_ICONS = new Set(['github', 'linkedin', 'telegram', 'youtube', 'instagram', 'email', 'link']);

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
      .map((paragraph, index) => readString(paragraph, `profile.about[${index}]`))
  };

  const education = readUniqueRecords(value.education, 'education', 50, (item, index) => ({
    id: readId(item, `education[${index}]`),
    degree: readString(item.degree, `education[${index}].degree`, 200),
    institution: readString(item.institution, `education[${index}].institution`, 200),
    period: readString(item.period, `education[${index}].period`, 100),
    status: readString(item.status, `education[${index}].status`, 100),
    description: readString(item.description, `education[${index}].description`),
    skills: readArray(item.skills, `education[${index}].skills`, 100)
      .map((skill, skillIndex) => readString(skill, `education[${index}].skills[${skillIndex}]`, 100))
  }));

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
