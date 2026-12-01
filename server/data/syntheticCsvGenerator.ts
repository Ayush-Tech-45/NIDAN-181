/**
 * Synthetic Demonstration CSV Generator (110 records)
 * Generates UTF-8 BOM CSV data containing realistic Hindi & English grievances
 * across Madhya Pradesh demonstration districts and public service departments.
 * Explicitly labelled as synthetic demonstration data (not connected to live MP CM Helpline 181).
 */

interface TemplateSeed {
  hindiText: string;
  englishText: string;
  category: string;
  department: string;
}

const TEMPLATES: TemplateSeed[] = [
  {
    hindiText: 'वार्ड 14 में पिछले 5 दिनों से पेयजल आपूर्ति कम दबाव से आ रही है और मुख्य पाइपलाइन में रिसाव है।',
    englishText: 'Low water pressure in Ward 14 tail-end lanes for 5 consecutive days due to leaking sluice valve.',
    category: 'Water Supply',
    department: 'Public Health Engineering',
  },
  {
    hindiText: 'शाम 7 से 10 बजे के बीच कृषि फीडर पर बार-बार बिजली ट्रिप हो रही है जिससे पंप बंद हो जाते हैं।',
    englishText: 'Repeated 11kV rural feeder tripping between 19:00 and 22:00 causing DTR fuse failure.',
    category: 'Power Outage',
    department: 'Energy & Power Distribution',
  },
  {
    hindiText: 'तहसील कार्यालय में भूमि नामांतरण प्रकरण निरीक्षण के बाद भी डिजिटल खसरे में अपडेट नहीं हुआ है।',
    englishText: 'Land mutation khasra update still pending on portal despite prior ticket closure after notice.',
    category: 'Land Mutation',
    department: 'Revenue & Land Records',
  },
  {
    hindiText: 'मुख्य बाजार क्षेत्र में कचरा संग्रहण वाहन शाम की पाली में नहीं आने से कंटेनर ओवरफ्लो हो रहा है।',
    englishText: 'Secondary waste transfer bin overflowing near central market corridor after 17:00.',
    category: 'Solid Waste Management',
    department: 'Urban Administration & Housing',
  },
  {
    hindiText: 'लिंक रोड की पुलिया बंद होने से बारिश का पानी सड़क पर भर रहा है और गड्ढे फिर से उखड़ गए हैं।',
    englishText: 'Choked stormwater culvert causing repeated road shoulder washout on district link road.',
    category: 'Road & Drainage',
    department: 'Public Works & Rural Roads',
  },
  {
    hindiText: 'बैंक शाखा विलय के बाद से सामाजिक सुरक्षा पेंशन राशि खाते में जमा नहीं हो पा रही है।',
    englishText: 'Monthly social welfare pension DBT rejected due to merged regional bank IFSC mismatch.',
    category: 'Welfare Disbursement',
    department: 'Social Justice & Welfare',
  },
  {
    hindiText: 'प्राथमिक स्वास्थ्य केंद्र में बच्चों की आवश्यक दवाइयों का स्टॉक दो सप्ताह से समाप्त है।',
    englishText: 'Primary health clinic reporting recurring stockout of essential pediatric antibiotics.',
    category: 'Healthcare Supply',
    department: 'Public Health & Family Clinics',
  },
  {
    hindiText: 'रिंग रोड सेक्टर 5 में स्ट्रीट लाइट टाइमर रिले खराब होने से रात में पूरा मार्ग अंधेरे में रहता है।',
    englishText: 'LED streetlight feeder tripping along Ring Road Sector 5 causing dark stretch at night.',
    category: 'Street Lighting',
    department: 'Urban Administration & Housing',
  },
];

const MP_DISTRICTS: Array<{ district: string; locations: string[] }> = [
  { district: 'Indore', locations: ['Ward 14 Vijay Nagar', 'Zone West-A Palasia', 'Rau Sector 3'] },
  { district: 'Bhopal', locations: ['Kolar Road Block C', 'MP Nagar Market', 'Bairagarh Ward 9'] },
  { district: 'Jabalpur', locations: ['Adhartal Spur 4', 'Garha Ward 11', 'Ranjhi East'] },
  { district: 'Gwalior', locations: ['Morar Tehsil 2', 'Lashkar Sector 6', 'Thatipur Block A'] },
  { district: 'Ujjain', locations: ['Freeganj Zone 2', 'Kshipra Feeder 4', 'Nanakheda Ward 7'] },
  { district: 'Sagar', locations: ['Makronia Circle 3', 'Civil Lines West', 'Khurai Link 5'] },
  { district: 'Rewa', locations: ['Sirmaur Chowk', 'Tehsil-2 Link Road', 'Govindgarh Block'] },
  { district: 'Satna', locations: ['Maihar Road Block B', 'Raghuraj Nagar', 'Amarpatan Rural'] },
  { district: 'Dewas', locations: ['AB Road Sector 5', 'Sonkatch Ward 3', 'Industrial Area 2'] },
  { district: 'Chhindwara', locations: ['Parasia Feeder 8', 'Gulabra Ward 12', 'Amarwara Block'] },
  { district: 'Ratlam', locations: ['Alot Link 4', 'Station Road Ward 6', 'Jaora Rural'] },
  { district: 'Vidisha', locations: ['Ganjbasoda Sector 1', 'Sanchi Road Ward 8', 'Kurwai Block'] },
];

const STATUSES = ['Open', 'In Progress', 'Escalated', 'Closed', 'Resolved', 'Reopened'];

function csvEscape(value: string | number | boolean): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateSyntheticSampleCsv(): string {
  const headers = [
    'complaint_id',
    'complaint_text',
    'category',
    'department',
    'district',
    'location',
    'submission_date',
    'resolution_date',
    'status',
    'is_reopened',
    'repeat_count',
  ];

  const lines: string[] = [headers.join(',')];

  for (let i = 1; i <= 110; i += 1) {
    const templateIdx =
      i >= 92 ? (i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 6) : (i - 1) % TEMPLATES.length;
    const template = TEMPLATES[templateIdx];
    const distInfo = MP_DISTRICTS[(i - 1) % MP_DISTRICTS.length];
    const locationRaw = distInfo.locations[(i - 1) % distInfo.locations.length];

    // Deliberately include 3 duplicate complaint IDs for realistic data cleaning demonstration
    let complaintId = `SYN-181-${String(1000 + i).padStart(4, '0')}`;
    if (i === 42) complaintId = 'SYN-181-1005';
    if (i === 77) complaintId = 'SYN-181-1012';
    if (i === 98) complaintId = 'SYN-181-1024';

    // Mix Hindi (55%), English (35%), and Mixed Hindi/English (10%)
    let complaintText: string;
    if (i % 10 === 0) {
      complaintText = `${template.hindiText} (Ref: ${distInfo.district} Demo Zone)`;
    } else if (i % 2 === 1 || i % 4 === 2) {
      complaintText = template.hindiText;
    } else {
      complaintText = template.englishText;
    }

    // Add deliberate extra whitespace in a few rows to exercise whitespace normalization
    if (i % 17 === 0) {
      complaintText = `  ${complaintText.replace(' ', '   ')}  `;
    }

    const day = ((i * 3) % 28) + 1;
    const month = i <= 55 ? 10 : 11;
    let submissionDate = `2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

    const status = STATUSES[(i - 1) % STATUSES.length];
    const isClosed = status === 'Closed' || status === 'Resolved';
    const isReopened = status === 'Reopened' || (i % 7 === 0);
    const repeatCount = isReopened ? ((i % 4) + 2) : (i % 5 === 0 ? 3 : 1);

    const resDay = Math.min(28, day + 3);
    const resolutionDate = isClosed
      ? `2026-${String(month).padStart(2, '0')}-${String(resDay).padStart(2, '0')}`
      : '';

    // Inject 2 invalid date formats + 2 missing optional locations for honest validation metrics
    if (i === 23) {
      submissionDate = '2026/99/41';
    }
    if (i === 64) {
      submissionDate = '31-02-2026';
    }

    const location = i === 19 || i === 53 ? '' : locationRaw;
    const category = i === 88 ? '' : template.category;

    // Row 105 intentionally left as an empty CSV row to test non-destructive empty-row detection
    if (i === 105) {
      lines.push(',,,,,,,,,,');
      continue;
    }

    lines.push(
      [
        complaintId,
        complaintText,
        category,
        template.department,
        distInfo.district,
        location,
        submissionDate,
        resolutionDate,
        status,
        isReopened ? 'true' : 'false',
        repeatCount,
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  // Prefix UTF-8 BOM so Excel and UTF-8 BOM parsers handle Hindi Devanagari cleanly
  return `\uFEFF${lines.join('\n')}`;
}
