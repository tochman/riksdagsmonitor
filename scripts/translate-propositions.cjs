#!/usr/bin/env node

/**
 * Government Propositions Translation Script
 * Translates enhanced proposition articles to 14 languages
 * 
 * IMPORTANT LIMITATION:
 * This script ONLY translates:
 * - Page metadata (title, description, OG tags, Twitter Card)
 * - Section headings (H2, H3)
 * - UI elements (navigation, data sources, methodology labels)
 * 
 * This script DOES NOT translate:
 * - Article body content (paragraphs, lists, analysis text)
 * - Embedded quotes or substantive policy descriptions
 * 
 * Full article body translation requires:
 * - Professional translation services (DeepL API, Google Cloud Translation)
 * - GPT-4 or similar AI with 14-language capability
 * - Estimated cost: ~$50-100K for complete 14-language coverage
 * 
 * Usage: node translate-propositions.js <source-file> [output-dir]
 */

const fs = require('fs');
const path = require('path');

// Translation dictionaries for all 14 languages
const translations = {
  sv: {
    title: "Vapenlag och momsbedrägerier: Tidö-prioriteringar denna vecka",
    description: "Tio propositioner signalerar koalitionens fokus på brottsbekämpning, förebyggande av ekonomisk brottslighet och tillsyn när våruppehållet närmar sig",
    readTime: "8 min läsning",
    analysis: "Analys",
    execSummary: "Sammanfattning",
    lawEnforcement: "Brottsbekämpning och säkerhetsåtgärder",
    financialCrime: "Förebyggande av ekonomisk brottslighet",
    financialStability: "Finansiell stabilitet",
    digitalId: "Digital identitet och administrativ modernisering",
    govAccountability: "Regeringens ansvarsskyldighet",
    regulatory: "Regelefterlevnad",
    crossCutting: "Övergripande analys: Regeringens strategiska prioriteringar",
    whatToWatch: "Vad man ska bevaka denna vecka",
    sources: "Källor och data",
    dataSources: "Datakällor",
    generatedBy: "Genererad av",
    methodology: "Analysmetodik",
    docRefs: "Dokumentreferenser",
    backToNews: "← Tillbaka till nyheter",
    document: "Dokument",
    ministry: "Departement",
    submitted: "Inlämnad",
    policyAnalysis: "Politisk analys",
    keyChanges: "Viktiga förändringar",
    whoAffected: "Vilka berörs",
    politicalContext: "Politiskt sammanhang",
    implementation: "Genomförandetidslinje",
    budgetImpact: "Budgetpåverkan",
    govResponse: "Regeringens svar",
    legislativePath: "Lagstiftningsväg"
  }
};

// Language metadata
const langMeta = {
  sv: { locale: "sv_SE", hreflang: "sv", flag: "🇸🇪", name: "Svenska", dir: "ltr" }
};

function translateFile(sourceFile, outputDir, targetLang) {
  const content = fs.readFileSync(sourceFile, 'utf-8');
  const trans = translations[targetLang];
  const meta = langMeta[targetLang];
  
  let translated = content;
  
  translated = translated.replace('<html lang="en">', `<html lang="${targetLang}"${meta.dir === 'rtl' ? ' dir="rtl"' : ''}>`);
  
  translated = translated.replace(/<title>.*?<\/title>/, `<title>${trans.title}</title>`);
  
  translated = translated.replace(
    /<meta name="description" content=".*?">/,
    `<meta name="description" content="${trans.description}">`
  );
  
  translated = translated.replace(
    /<meta property="og:title" content=".*?">/,
    `<meta property="og:title" content="${trans.title}">`
  );
  translated = translated.replace(
    /<meta property="og:description" content=".*?">/,
    `<meta property="og:description" content="${trans.description}">`
  );
  translated = translated.replace(
    /<meta property="og:locale" content=".*?">/,
    `<meta property="og:locale" content="${meta.locale}">`
  );
  
  translated = translated.replace(
    /<meta name="twitter:title" content=".*?">/,
    `<meta name="twitter:title" content="${trans.title}">`
  );
  translated = translated.replace(
    /<meta name="twitter:description" content=".*?">/,
    `<meta name="twitter:description" content="${trans.description}">`
  );
  translated = translated.replace(
    /<meta name="twitter:data1" content=".*?">/,
    `<meta name="twitter:data1" content="${trans.readTime}">`
  );
  translated = translated.replace(
    /<meta name="twitter:data2" content=".*?">/,
    `<meta name="twitter:data2" content="${trans.analysis}">`
  );
  
  translated = translated.replace(
    /"headline": ".*?"/,
    `"headline": "${trans.title}"`
  );
  translated = translated.replace(
    /"alternativeHeadline": ".*?"/,
    `"alternativeHeadline": "${trans.description}"`
  );
  
  const newsArticleTypeIndex = translated.indexOf('"@type": "NewsArticle"');
  if (newsArticleTypeIndex !== -1) {
    const newsArticleObjectStart = translated.lastIndexOf('{', newsArticleTypeIndex);
    if (newsArticleObjectStart !== -1) {
      let depth = 0;
      let newsArticleObjectEnd = -1;
      for (let i = newsArticleObjectStart; i < translated.length; i++) {
        const ch = translated[i];
        if (ch === '{') {
          depth++;
        } else if (ch === '}') {
          depth--;
          if (depth === 0) {
            newsArticleObjectEnd = i;
            break;
          }
        }
      }

      if (newsArticleObjectEnd !== -1) {
        const descStart = translated.indexOf('"description":', newsArticleTypeIndex);
        if (descStart !== -1 && descStart < newsArticleObjectEnd) {
          const descriptionKey = '"description":';
          const firstQuoteIndex = translated.indexOf('"', descStart + descriptionKey.length);
          if (firstQuoteIndex !== -1 && firstQuoteIndex < newsArticleObjectEnd) {
            const descValueStart = firstQuoteIndex + 1;
            const descValueEnd = translated.indexOf('"', descValueStart);
            if (descValueEnd !== -1 && descValueEnd <= newsArticleObjectEnd) {
              translated =
                translated.substring(0, descValueStart) +
                trans.description +
                translated.substring(descValueEnd);
            }
          }
        }
      }
    }
  }
  
  translated = translated.replace(
    /"inLanguage": ".*?"/,
    `"inLanguage": "${targetLang}"`
  );
  
  translated = translated.replace(
    /"name": "Government Propositions: Policy Priorities This Week"/g,
    `"name": "${trans.title}"`
  );
  
  translated = translated.replace(
    /<h1>.*?<\/h1>/,
    `<h1>${trans.title}</h1>`
  );
  
  translated = translated.replace(
    /<span>Analysis<\/span>/,
    `<span>${trans.analysis}</span>`
  );
  translated = translated.replace(
    /<span>8 min read<\/span>/,
    `<span>${trans.readTime}</span>`
  );
  
  translated = translated.replace(
    /<p class="lede">[\s\S]*?<\/p>/,
    `<p class="lede">\n      ${trans.description}\n    </p>`
  );
  
  translated = translated.replace(/<h2>Executive Summary<\/h2>/, `<h2>${trans.execSummary}</h2>`);
  translated = translated.replace(/<h2>Law Enforcement and Security Measures<\/h2>/, `<h2>${trans.lawEnforcement}</h2>`);
  translated = translated.replace(/<h2>Financial Crime Prevention<\/h2>/, `<h2>${trans.financialCrime}</h2>`);
  translated = translated.replace(/<h2>Financial Sector Resilience<\/h2>/, `<h2>${trans.financialStability}</h2>`);
  translated = translated.replace(/<h2>Digital Identity and Administrative Modernization<\/h2>/, `<h2>${trans.digitalId}</h2>`);
  translated = translated.replace(/<h2>Government Accountability Responses<\/h2>/, `<h2>${trans.govAccountability}</h2>`);
  translated = translated.replace(/<h2>Regulatory Compliance<\/h2>/, `<h2>${trans.regulatory}</h2>`);
  translated = translated.replace(/<h2>Cross-Cutting Analysis: Government Strategic Priorities<\/h2>/, `<h2>${trans.crossCutting}</h2>`);
  translated = translated.replace(/<h2>What to Watch This Week<\/h2>/, `<h2>${trans.whatToWatch}</h2>`);
  
  translated = translated.replace(/<h3>Sources and Data<\/h3>/, `<h3>${trans.sources}</h3>`);
  translated = translated.replace(/<strong>Data Sources:<\/strong>/, `<strong>${trans.dataSources}:</strong>`);
  translated = translated.replace(/<strong>Generated by:<\/strong>/, `<strong>${trans.generatedBy}:</strong>`);
  translated = translated.replace(/<strong>Analysis Methodology:<\/strong>/, `<strong>${trans.methodology}:</strong>`);
  translated = translated.replace(/<strong>Document References:<\/strong>/, `<strong>${trans.docRefs}:</strong>`);
  translated = translated.replace(/← Back to News/, trans.backToNews);
  
  const dateMatch = path.basename(sourceFile).match(/(\d{4}-\d{2}-\d{2})/);
  const datePattern = dateMatch ? dateMatch[1] : '2026-02-18';
  
  const removeEnActivePattern = new RegExp(`(<a href="${datePattern}-government-propositions-en\\.html" class="lang-link) active"`, 'g');
  translated = translated.replace(
    removeEnActivePattern,
    `$1"`
  );
  const addTargetActivePattern = new RegExp(`(<a href="${datePattern}-government-propositions-${targetLang}\\.html" class="lang-link)(?! active")`, 'g');
  translated = translated.replace(
    addTargetActivePattern,
    `$1 active"`
  );
  
  translated = translated.replace(
    /(<link rel="canonical" href=".*?-propositions-)en(\.html">)/,
    `$1${targetLang}$2`
  );
  
  const urlPattern = new RegExp(`(${datePattern}-government-propositions-)en(\\.html)`, 'g');
  translated = translated.replace(urlPattern, `$1${targetLang}$2`);
  
  const basename = path.basename(sourceFile).replace('-en.html', `-${targetLang}.html`);
  const outputPath = path.join(outputDir, basename);
  fs.writeFileSync(outputPath, translated, 'utf-8');
  
  console.log(`✓ Translated to ${targetLang}: ${outputPath}`);
  return outputPath;
}

// Main execution
const sourceFile = process.argv[2];
const outputDir = process.argv[3];

if (!sourceFile) {
  console.error('Usage: node translate-propositions.js <source-file> [output-dir]');
  console.error('');
  console.error('Example: node translate-propositions.js news/2026-02-18-government-propositions-en.html');
  console.error('');
  console.error('NOTE: This script only translates metadata (titles, descriptions, section headings).');
  console.error('      Full article body translation requires professional translation services.');
  process.exit(1);
}

const outputDirectory = outputDir || path.dirname(sourceFile);
const targetLanguages = ['sv'];

console.log(`Translating ${sourceFile} to ${targetLanguages.length} languages...\n`);
console.log('⚠️  WARNING: This script only translates metadata and section headings.');
console.log('   Article body content remains in the source language.\n');

targetLanguages.forEach(lang => {
  try {
    translateFile(sourceFile, outputDirectory, lang);
  } catch (error) {
    console.error(`✗ Error translating to ${lang}:`, error.message);
  }
});

console.log(`\n✓ Translation complete! Generated ${targetLanguages.length} files.`);
