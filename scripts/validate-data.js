#!/usr/bin/env node
/*
 * 寻味地图 · data.json 校验脚本
 * ---------------------------------------------------------------------
 * 作用：在 Pull Request 阶段检查 data.json 的 JSON 语法、字段格式、
 *       编号引用关系和内容长度，帮助维护者与贡献者快速发现问题。
 *
 * 用法：
 *   node scripts/validate-data.js                 # 校验项目根目录的 data.json
 *   node scripts/validate-data.js path/to/data.json
 *
 * 说明：
 *   - 只使用 Node.js 内置模块，不需要 npm install，不联网，不收集任何信息。
 *   - 本脚本只做格式与规则校验，不能替代人工审核；合并 PR 前请维护者
 *     确认信息真实、公开、无广告、无虚假评价、无个人隐私。
 *   - 合规提醒：本项目第一期托管于 GitHub Pages，不投放任何广告；
 *     未来如需投放广告，须先迁移到允许商业化的托管平台并办理 ICP
 *     经营许可证，广告内容须审核，涉及个性化推荐须依法告知并取得同意。
 * ---------------------------------------------------------------------
 */

'use strict';

const fs = require('node:fs');
const path = require('node:path');

/** 字段长度限制，与 index.html 的 maxlength、app.js 的 LIMITS 保持一致 */
const LIMITS = {
  name: 40,
  address: 80,
  price: 20,
  description: 200,
  dishLength: 20,
  dishCount: 8,
  tagLength: 12,
  tagCount: 6
};

/** 首页「前言」的限制，与 app.js 的渲染逻辑和 style.css 的排版保持一致 */
const PREFACE_LIMITS = {
  titleLength: 12,
  paragraphCount: 5,
  paragraphLength: 300
};

const RESTAURANT_KEYS = new Set([
  'id', 'name', 'cityId', 'categoryIds', 'address', 'price', 'rating',
  'recommendedDishes', 'tags', 'description', 'updatedAt', 'isSample'
]);

const ID_PATTERN = /^[a-z0-9][a-z0-9-]{1,63}$/;
const CATEGORY_ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const URL_PATTERN = /(https?:\/\/|www\.)\S+/i;
const PHONE_PATTERN = /(?<!\d)1[3-9]\d{9}(?!\d)/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isoDateAfterDays(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** 把 JSON.parse 的 position 转成“第几行第几列”，方便在 GitHub 网页里定位 */
function describeJsonError(text, error) {
  const message = String(error && error.message ? error.message : error);
  const match = message.match(/position (\d+)/);
  if (!match) {
    return { message, where: '' };
  }
  const position = Number(match[1]);
  const before = text.slice(0, position);
  const line = before.split('\n').length;
  const column = position - before.lastIndexOf('\n');
  return { message, where: `第 ${line} 行第 ${column} 列附近` };
}

function readJsonFile(filePath) {
  let text;
  try {
    text = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    return { error: `无法读取文件：${error.message}` };
  }
  text = text.replace(/^\uFEFF/, '');
  try {
    return { data: JSON.parse(text), text };
  } catch (error) {
    const info = describeJsonError(text, error);
    const where = info.where ? `（${info.where}）` : '';
    return {
      error: `不是合法的 JSON${where}：${info.message}。常见原因：漏写逗号、多写逗号、引号或括号没有成对。`
    };
  }
}

function validateData(root) {
  const errors = [];
  const warnings = [];
  const addError = message => errors.push(message);
  const addWarning = message => warnings.push(message);

  if (!isPlainObject(root)) {
    addError('data.json 的最外层必须是一个 JSON 对象（以 { 开头、以 } 结尾）。');
    return { errors, warnings, summary: null };
  }

  for (const key of Object.keys(root)) {
    if (!['$schema', 'meta', 'regions', 'categories', 'restaurants'].includes(key)) {
      addWarning(`顶层出现了未知字段「${key}」，请确认不是拼写错误。`);
    }
  }

  /* ------------------------------ meta ------------------------------ */
  if (!isPlainObject(root.meta)) {
    addError('缺少 meta 对象（站点基本信息）。');
  } else {
    const meta = root.meta;
    if (!isNonEmptyString(meta.siteName)) {
      addError('meta.siteName 必须是非空文字，例如 "寻味地图"。');
    }
    if (!isValidDate(meta.updatedAt)) {
      addError('meta.updatedAt 必须是 YYYY-MM-DD 格式的合法日期，例如 "2026-12-20"。');
    }
    if (!isNonEmptyString(meta.license)) {
      addError('meta.license 必须是非空文字，例如 "MIT"。');
    }
    if (meta.preface !== undefined) {
      validatePreface(meta.preface, addError, addWarning);
    }
    if (meta.repo !== undefined) {
      if (!isPlainObject(meta.repo)) {
        addError('meta.repo 必须是对象，例如 { "owner": "", "name": "xunwei-ditu", "branch": "main" }。');
      } else {
        if (meta.repo.owner !== undefined && typeof meta.repo.owner !== 'string') {
          addError('meta.repo.owner 必须是文字（可以留空字符串，让网页按网址自动识别）。');
        }
        if (meta.repo.name !== undefined && typeof meta.repo.name !== 'string') {
          addError('meta.repo.name 必须是文字。');
        }
        if (meta.repo.branch !== undefined && !isNonEmptyString(meta.repo.branch)) {
          addError('meta.repo.branch 必须是非空文字，例如 "main"。');
        }
      }
    }
  }

  /* ----------------------------- regions ---------------------------- */
  const cityIds = new Set();
  let provinceCount = 0;
  let cityCount = 0;

  if (!Array.isArray(root.regions)) {
    addError('缺少 regions 数组（省份与城市列表）。');
  } else if (root.regions.length === 0) {
    addError('regions 不能为空，至少需要保留一个省份。');
  } else {
    const provinceCodes = new Set();
    root.regions.forEach((region, regionIndex) => {
      const regionLabel = `regions[${regionIndex}]`;
      if (!isPlainObject(region)) {
        addError(`${regionLabel} 必须是对象。`);
        return;
      }
      if (!isNonEmptyString(region.code)) {
        addError(`${regionLabel}.code 必须是非空文字（如 "11"）。`);
      } else if (provinceCodes.has(region.code)) {
        addError(`${regionLabel}.code 重复："${region.code}"。`);
      } else {
        provinceCodes.add(region.code);
      }
      if (!isNonEmptyString(region.name)) {
        addError(`${regionLabel}.name 必须是非空文字（如 "北京市"）。`);
      }
      if (!Array.isArray(region.cities) || region.cities.length === 0) {
        addError(`${regionLabel}（${region.name || '未命名'}）必须包含非空的 cities 数组。`);
        return;
      }
      provinceCount += 1;
      region.cities.forEach((city, cityIndex) => {
        const cityLabel = `${regionLabel}.cities[${cityIndex}]`;
        if (!isPlainObject(city)) {
          addError(`${cityLabel} 必须是对象。`);
          return;
        }
        if (!isNonEmptyString(city.id)) {
          addError(`${cityLabel}.id 必须是非空文字（如 "110100"）。`);
        } else if (cityIds.has(city.id)) {
          addError(`${cityLabel}.id 重复："${city.id}"。每个城市的 id 必须唯一。`);
        } else {
          cityIds.add(city.id);
          cityCount += 1;
        }
        if (!isNonEmptyString(city.name)) {
          addError(`${cityLabel}.name 必须是非空文字（如 "北京市"）。`);
        }
      });
    });
  }

  /* ---------------------------- categories -------------------------- */
  const categoryIds = new Set();
  let categoryCount = 0;

  if (!Array.isArray(root.categories)) {
    addError('缺少 categories 数组（餐饮分类列表）。');
  } else if (root.categories.length === 0) {
    addError('categories 不能为空，至少需要保留一个分类。');
  } else {
    root.categories.forEach((category, index) => {
      const label = `categories[${index}]`;
      if (!isPlainObject(category)) {
        addError(`${label} 必须是对象。`);
        return;
      }
      if (!isNonEmptyString(category.id)) {
        addError(`${label}.id 必须是非空文字（如 "stir-fry-buffet"）。`);
      } else if (!CATEGORY_ID_PATTERN.test(category.id)) {
        addError(`${label}.id 只能使用小写字母、数字和连字符："${category.id}"。`);
      } else if (categoryIds.has(category.id)) {
        addError(`${label}.id 重复："${category.id}"。`);
      } else {
        categoryIds.add(category.id);
        categoryCount += 1;
      }
      if (!isNonEmptyString(category.name)) {
        addError(`${label}.name 必须是非空文字（如 "自助炒菜"）。`);
      }
      if (category.icon !== undefined && typeof category.icon !== 'string') {
        addError(`${label}.icon 必须是文字（可留空或填一个表情符号）。`);
      }
      if (category.description !== undefined && typeof category.description !== 'string') {
        addError(`${label}.description 必须是文字。`);
      }
    });
  }

  /* ---------------------------- restaurants ------------------------- */
  const restaurantIds = new Set();
  const futureLimit = isoDateAfterDays(1);
  let restaurantCount = 0;
  let sampleCount = 0;
  let latestRestaurantDate = '';

  if (!Array.isArray(root.restaurants)) {
    addError('缺少 restaurants 数组（饭馆列表）。');
  } else {
    root.restaurants.forEach((item, index) => {
      const base = `restaurants[${index}]`;
      if (!isPlainObject(item)) {
        addError(`${base} 必须是对象（用 { } 包裹的一条饭馆记录）。`);
        return;
      }
      restaurantCount += 1;
      const rawName = isNonEmptyString(item.name) ? item.name.trim() : '';
      const shortName = rawName.length > 18 ? `${rawName.slice(0, 18)}…` : rawName;
      const label = shortName ? `${base}「${shortName}」` : base;

      for (const key of Object.keys(item)) {
        if (!RESTAURANT_KEYS.has(key)) {
          addWarning(`${label}：出现了未知字段「${key}」，请确认不是拼写错误（该字段不会显示在网页上）。`);
        }
      }

      // id
      if (!isNonEmptyString(item.id)) {
        addError(`${label}：缺少 id（饭馆唯一编号，新增时请用网页表单生成）。`);
      } else if (!ID_PATTERN.test(item.id)) {
        addError(`${label}：id「${item.id}」格式不正确，只能使用小写字母、数字和连字符，长度 2–64，且以字母或数字开头。`);
      } else if (restaurantIds.has(item.id)) {
        addError(`${label}：id「${item.id}」与前面的记录重复，每条饭馆的 id 必须唯一。`);
      } else {
        restaurantIds.add(item.id);
      }

      // name
      if (!isNonEmptyString(item.name)) {
        addError(`${label}：缺少 name（饭馆名称）。`);
      } else if (item.name.length > LIMITS.name) {
        addError(`${label}：name 超过 ${LIMITS.name} 个字（当前 ${item.name.length} 个）。`);
      }

      // cityId
      if (!isNonEmptyString(item.cityId)) {
        addError(`${label}：缺少 cityId（所在城市的编号，如 "110100"）。`);
      } else if (cityIds.size > 0 && !cityIds.has(item.cityId)) {
        addError(`${label}：cityId「${item.cityId}」不在 regions 中，请从 data.json 的 regions 里选择正确的城市编号。`);
      }

      // categoryIds
      if (!Array.isArray(item.categoryIds) || item.categoryIds.length === 0) {
        addError(`${label}：categoryIds 必须是非空数组，至少选择 1 个分类，例如 ["stir-fry-buffet"]。`);
      } else {
        const seen = new Set();
        item.categoryIds.forEach((categoryId, categoryIndex) => {
          if (!isNonEmptyString(categoryId)) {
            addError(`${label}：categoryIds[${categoryIndex}] 必须是非空文字。`);
            return;
          }
          if (categoryIds.size > 0 && !categoryIds.has(categoryId)) {
            addError(`${label}：分类「${categoryId}」不存在，请使用 categories 中已有的 id，如 "stir-fry-buffet"。`);
          }
          if (seen.has(categoryId)) {
            addError(`${label}：分类「${categoryId}」重复填写了。`);
          }
          seen.add(categoryId);
        });
      }

      // address
      if (!isNonEmptyString(item.address)) {
        addError(`${label}：缺少 address（详细地址，只写公开营业地址）。`);
      } else if (item.address.length > LIMITS.address) {
        addError(`${label}：address 超过 ${LIMITS.address} 个字（当前 ${item.address.length} 个）。`);
      }

      // description
      if (!isNonEmptyString(item.description)) {
        addError(`${label}：缺少 description（一句话介绍，说明这家店的特点）。`);
      } else if (item.description.length > LIMITS.description) {
        addError(`${label}：description 超过 ${LIMITS.description} 个字（当前 ${item.description.length} 个）。`);
      }

      // price（可选）
      if (item.price !== undefined && item.price !== null) {
        if (typeof item.price !== 'string') {
          addError(`${label}：price 必须是文字（例如 "¥35–50/人"），没有可填 ""。`);
        } else if (item.price.length > LIMITS.price) {
          addError(`${label}：price 超过 ${LIMITS.price} 个字（当前 ${item.price.length} 个）。`);
        }
      }

      // rating（可选）
      if (item.rating !== undefined && item.rating !== null) {
        if (typeof item.rating !== 'number' || !Number.isFinite(item.rating)) {
          addError(`${label}：rating 必须是 0 到 5 之间的数字，不评分请填 null。`);
        } else if (item.rating < 0 || item.rating > 5) {
          addError(`${label}：rating 必须在 0 到 5 之间（当前 ${item.rating}）。`);
        }
      }

      // recommendedDishes（可选）
      if (item.recommendedDishes !== undefined) {
        if (!Array.isArray(item.recommendedDishes)) {
          addError(`${label}：recommendedDishes 必须是数组（推荐菜品列表），没有可填 []。`);
        } else {
          if (item.recommendedDishes.length > LIMITS.dishCount) {
            addError(`${label}：recommendedDishes 最多 ${LIMITS.dishCount} 个（当前 ${item.recommendedDishes.length} 个）。`);
          }
          const seen = new Set();
          item.recommendedDishes.forEach((dish, dishIndex) => {
            if (!isNonEmptyString(dish)) {
              addError(`${label}：recommendedDishes[${dishIndex}] 必须是非空文字。`);
              return;
            }
            const trimmed = dish.trim();
            if (trimmed.length > LIMITS.dishLength) {
              addError(`${label}：推荐菜品「${trimmed}」超过 ${LIMITS.dishLength} 个字。`);
            }
            if (seen.has(trimmed)) {
              addWarning(`${label}：推荐菜品「${trimmed}」重复出现。`);
            }
            seen.add(trimmed);
          });
        }
      }

      // tags（可选）
      if (item.tags !== undefined) {
        if (!Array.isArray(item.tags)) {
          addError(`${label}：tags 必须是数组（特色标签列表），没有可填 []。`);
        } else {
          if (item.tags.length > LIMITS.tagCount) {
            addError(`${label}：tags 最多 ${LIMITS.tagCount} 个（当前 ${item.tags.length} 个）。`);
          }
          const seen = new Set();
          item.tags.forEach((tag, tagIndex) => {
            if (!isNonEmptyString(tag)) {
              addError(`${label}：tags[${tagIndex}] 必须是非空文字。`);
              return;
            }
            const trimmed = tag.trim();
            if (trimmed.length > LIMITS.tagLength) {
              addError(`${label}：特色标签「${trimmed}」超过 ${LIMITS.tagLength} 个字。`);
            }
            if (seen.has(trimmed)) {
              addWarning(`${label}：特色标签「${trimmed}」重复出现。`);
            }
            seen.add(trimmed);
          });
        }
      }

      // updatedAt
      if (!isValidDate(item.updatedAt)) {
        addError(`${label}：updatedAt 必须是 YYYY-MM-DD 格式的合法日期，例如 "2026-12-20"。`);
      } else {
        if (item.updatedAt > latestRestaurantDate) {
          latestRestaurantDate = item.updatedAt;
        }
        if (item.updatedAt > futureLimit) {
          addWarning(`${label}：updatedAt（${item.updatedAt}）晚于今天，请确认日期是否填写正确。`);
        }
      }

      // isSample（可选）
      if (item.isSample !== undefined) {
        if (typeof item.isSample !== 'boolean') {
          addError(`${label}：isSample 只能是 true 或 false（不写则视为真实信息）。`);
        } else if (item.isSample === true) {
          sampleCount += 1;
        }
      }

      // 合规提醒：仅提示维护者人工确认，不直接判定为违规
      const textToCheck = []
        .concat(isNonEmptyString(item.name) ? [item.name] : [])
        .concat(isNonEmptyString(item.address) ? [item.address] : [])
        .concat(isNonEmptyString(item.description) ? [item.description] : [])
        .concat(typeof item.price === 'string' ? [item.price] : [])
        .concat(Array.isArray(item.tags) ? item.tags.filter(tag => typeof tag === 'string') : [])
        .concat(Array.isArray(item.recommendedDishes) ? item.recommendedDishes.filter(dish => typeof dish === 'string') : [])
        .join(' ');
      if (URL_PATTERN.test(textToCheck)) {
        addWarning(`${label}：内容中出现网址，请维护者确认不是广告、推广链接或虚假信息。`);
      }
      if (PHONE_PATTERN.test(textToCheck)) {
        addWarning(`${label}：内容中疑似出现手机号，请维护者确认不是个人隐私信息。`);
      }
    });
  }

  // meta.updatedAt 与饭馆记录日期的一致性提醒
  if (
    isPlainObject(root.meta) && isValidDate(root.meta.updatedAt) &&
    latestRestaurantDate && root.meta.updatedAt < latestRestaurantDate
  ) {
    addWarning(`meta.updatedAt（${root.meta.updatedAt}）早于饭馆记录里的最新日期（${latestRestaurantDate}），建议顺手把文件顶部的 meta.updatedAt 更新为最新日期。`);
  }

  return {
    errors,
    warnings,
    summary: { provinceCount, cityCount, categoryCount, restaurantCount, sampleCount }
  };
}

/**
 * 校验首页「前言」配置：meta.preface = { title?, paragraphs: string[] }。
 * 该字段是可选的；删掉整个字段后网页会自动隐藏前言区块。
 */
function validatePreface(preface, addError, addWarning) {
  if (!isPlainObject(preface)) {
    addError('meta.preface 必须是对象，例如 { "title": "前言", "paragraphs": ["第一段文字", "第二段文字"] }。');
    return;
  }

  for (const key of Object.keys(preface)) {
    if (!['title', 'paragraphs'].includes(key)) {
      addWarning(`meta.preface 里出现了未知字段「${key}」，目前只识别 title 和 paragraphs，请确认不是拼写错误。`);
    }
  }

  if (preface.title !== undefined) {
    if (!isNonEmptyString(preface.title)) {
      addError('meta.preface.title 必须是非空文字，例如 "前言"。');
    } else if (preface.title.trim().length > PREFACE_LIMITS.titleLength) {
      addError(`meta.preface.title 最多 ${PREFACE_LIMITS.titleLength} 个字，建议写成「前言」或「写在前面」。`);
    }
  }

  if (!Array.isArray(preface.paragraphs)) {
    addError('meta.preface.paragraphs 必须是段落文字数组，例如 ["第一段文字", "第二段文字"]。');
    return;
  }

  if (preface.paragraphs.length === 0) {
    addError('meta.preface.paragraphs 不能是空数组；至少要写一段文字，或者删掉整个 meta.preface（网页会自动隐藏前言）。');
    return;
  }

  if (preface.paragraphs.length > PREFACE_LIMITS.paragraphCount) {
    addError(`meta.preface.paragraphs 最多 ${PREFACE_LIMITS.paragraphCount} 段，目前有 ${preface.paragraphs.length} 段，请合并精简。`);
  }

  preface.paragraphs.forEach((paragraph, index) => {
    const label = `meta.preface.paragraphs[${index}]`;
    if (!isNonEmptyString(paragraph)) {
      addError(`${label} 必须是非空文字（不能只有空格）。`);
      return;
    }
    const length = paragraph.trim().length;
    if (length > PREFACE_LIMITS.paragraphLength) {
      addError(`${label} 最多 ${PREFACE_LIMITS.paragraphLength} 个字，目前 ${length} 个字，请精简。`);
    }
  });
}

function printList(title, items, marker) {
  if (!items.length) {
    return;
  }
  console.log('');
  console.log(title);
  items.forEach((item, index) => {
    console.log(`  ${index + 1}. ${marker} ${item}`);
  });
}

function main() {
  const fileArg = process.argv[2];
  const filePath = fileArg
    ? path.resolve(process.cwd(), fileArg)
    : path.resolve(__dirname, '..', 'data.json');

  console.log('寻味地图 · data.json 校验');
  console.log(`文件：${filePath}`);
  console.log('');

  const result = readJsonFile(filePath);
  if (result.error) {
    console.log(`❌ ${result.error}`);
    console.log('');
    console.log('校验结果：❌ 未通过（data.json 无法解析）。');
    // GitHub Actions 会识别下面这行，在日志顶部显示红色错误提示
    console.log('::error title=data.json 校验未通过::文件不是合法的 JSON，请展开日志查看具体位置。');
    process.exitCode = 1;
    return;
  }

  const { errors, warnings, summary } = validateData(result.data);

  printList(`必须修改（${errors.length} 项）：`, errors, '❌');
  printList(`提醒（${warnings.length} 项，不阻止合并，但请维护者确认）：`, warnings, '⚠️');

  console.log('');
  if (errors.length > 0) {
    console.log(`校验结果：❌ 未通过，发现 ${errors.length} 个必须修改的问题。请修改 data.json 后重新提交。`);
    console.log(`::error title=data.json 校验未通过::发现 ${errors.length} 个问题，请展开日志查看「必须修改」列表。`);
    process.exitCode = 1;
    return;
  }

  const { provinceCount, cityCount, categoryCount, restaurantCount, sampleCount } = summary;
  console.log(`校验结果：✅ 通过。${provinceCount} 个省级地区、${cityCount} 个城市、${categoryCount} 个分类、${restaurantCount} 条饭馆记录（其中示例数据 ${sampleCount} 条）。`);
  if (warnings.length > 0) {
    console.log(`::warning title=data.json 校验通过（有 ${warnings.length} 条提醒）::格式没有问题，但请维护者查看日志中的提醒项并人工确认内容。`);
  }
  console.log(`::notice title=data.json 校验通过::${provinceCount} 个省级地区、${cityCount} 个城市、${categoryCount} 个分类、${restaurantCount} 条饭馆记录。`);
}

main();
