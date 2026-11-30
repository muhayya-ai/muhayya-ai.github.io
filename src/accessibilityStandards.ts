export type StandardCriterion = {
  identifier: string
  category: string
  title: [string, string]
  requirement: [string, string]
  method: [string, string]
  page: string
  supported: boolean
}

export const accessibilityStandards: StandardCriterion[] = [
  {
    identifier: 'RAMP-WIDTH',
    category: 'ramps',
    title: [
      'العرض الصافي بين الدرابزين',
      'Clear width between handrails'
    ],
    requirement: [
      'من 950 إلى 1100 ملم',
      '950–1100 mm'
    ],
    method: [
      'القياس الميداني',
      'On-site measurement'
    ],
    page: '11',
    supported: true
  },
  {
    identifier: 'RAMP-SLOPE',
    category: 'ramps',
    title: [
      'ميل المنحدر',
      'Ramp slope'
    ],
    requirement: [
      'من 4% إلى 6.25% للمنحدرات الداخلية والخارجية الاعتيادية',
      '4–6.25% for standard indoor and outdoor ramps'
    ],
    method: [
      'القياس المباشر أو الحساب من الارتفاع والطول الأفقي',
      'Direct measurement or calculation from rise and horizontal run'
    ],
    page: '12',
    supported: true
  },
  {
    identifier: 'RAMP-ILLUMINATION',
    category: 'ramps',
    title: [
      'إضاءة المنحدر',
      'Ramp illumination'
    ],
    requirement: [
      '100 لوكس على الأقل',
      'Minimum 100 lux'
    ],
    method: [
      'القياس الميداني لشدة الإضاءة',
      'On-site illumination measurement'
    ],
    page: '11',
    supported: true
  },
{
  "identifier": "PARKING-WIDTH",
  "category": "parking",
  "title": [
    "أبعاد المواقف المتعامدة",
    "Perpendicular parking dimensions"
  ],
  "requirement": [
    "العرض الإجمالي مع ممر الوصول 4200 ملم، والطول 6100 ملم.",
    "Combined parking and access aisle width: 4200 mm; length: 6100 mm."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "6",
  "supported": false
},
{
  "identifier": "PARKING-AISLE",
  "category": "parking",
  "title": [
    "عرض ممر الوصول",
    "Access aisle width"
  ],
  "requirement": [
    "1500 ملم حد أدنى، و2100 ملم مقاس مثالي.",
    "Minimum 1500 mm; ideal width 2100 mm."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "6",
  "supported": false
},
{
  "identifier": "PARKING-SIGN",
  "category": "parking",
  "title": [
    "علامة الوصول الشامل",
    "Accessibility marking"
  ],
  "requirement": [
    "وجود رمز الوصول الشامل على أرضية الموقف.",
    "International Symbol of Access marked on the parking surface."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "6",
  "supported": false
},
{
  "identifier": "PARKING-LOCATION",
  "category": "parking",
  "title": [
    "موقع المواقف المخصصة",
    "Accessible parking location"
  ],
  "requirement": [
    "القرب من المدخل الذي يسهل الوصول إليه، وتقليل الحاجة لعبور الطريق.",
    "Close to an accessible entrance, minimizing road crossings."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "9",
  "supported": false
},
{
  "identifier": "PARKING-SLOPE",
  "category": "parking",
  "title": [
    "ميل سطح الموقف",
    "Parking surface slope"
  ],
  "requirement": [
    "2% حد أقصى للميل الطولي والعرضي.",
    "Maximum 2% running and cross slope."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "13",
  "supported": false
},
{
  "identifier": "PARKING-SURFACE",
  "category": "parking",
  "title": [
    "سطح الموقف",
    "Parking surface"
  ],
  "requirement": [
    "سطح ثابت وسلس ومستقر.",
    "Firm, smooth and stable surface."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "13",
  "supported": false
},
{
  "identifier": "ELEVATOR-ROUTE",
  "category": "elevators",
  "title": [
    "مسار الوصول إلى المصعد",
    "Accessible elevator route"
  ],
  "requirement": [
    "وجود المصعد على مسار يسهل الوصول إليه.",
    "Elevator located on an accessible route."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "17",
  "supported": false
},
{
  "identifier": "ELEVATOR-DOOR",
  "category": "elevators",
  "title": [
    "عرض باب المصعد",
    "Elevator door width"
  ],
  "requirement": [
    "900 ملم على الأقل.",
    "Minimum 900 mm."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "19",
  "supported": false
},
{
  "identifier": "ELEVATOR-CONTRAST",
  "category": "elevators",
  "title": [
    "التباين اللوني",
    "Visual contrast"
  ],
  "requirement": [
    "تمييز لون الباب والعتبة عن الأسطح المجاورة.",
    "Door and threshold contrast with adjacent surfaces."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "18",
  "supported": false
},
{
  "identifier": "ELEVATOR-OPENING",
  "category": "elevators",
  "title": [
    "آلية فتح الأبواب",
    "Door operation"
  ],
  "requirement": [
    "فتح وإغلاق آلي أفقي، ويفضل استمرار الفتح 8 ثوانٍ على الأقل.",
    "Automatic horizontal sliding doors; preferably open for at least 8 seconds."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "18",
  "supported": false
},
{
  "identifier": "ELEVATOR-CABIN",
  "category": "elevators",
  "title": [
    "العرض الداخلي للعربة",
    "Elevator cabin width"
  ],
  "requirement": [
    "1725 ملم على الأقل، ويوصى بزيادته إلى 2025 ملم في المنشآت العامة عالية الإشغال.",
    "Minimum 1725 mm; 2025 mm recommended in high-occupancy public facilities."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "19",
  "supported": false
},
{
  "identifier": "ELEVATOR-HANDRAIL",
  "category": "elevators",
  "title": [
    "ارتفاع الدرابزين",
    "Handrail height"
  ],
  "requirement": [
    "من 800 إلى 900 ملم فوق أرضية العربة.",
    "800–900 mm above the cabin floor."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "19",
  "supported": false
},
{
  "identifier": "ELEVATOR-CONTROLS",
  "category": "elevators",
  "title": [
    "ارتفاع أزرار التحكم الداخلية",
    "Internal control height"
  ],
  "requirement": [
    "من 900 إلى 1200 ملم فوق أرضية المصعد.",
    "900–1200 mm above the cabin floor."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "19",
  "supported": false
},
{
  "identifier": "ELEVATOR-FLOOR",
  "category": "elevators",
  "title": [
    "أرضية المصعد",
    "Elevator flooring"
  ],
  "requirement": [
    "أرضية صلبة ومقاومة للانزلاق.",
    "Firm and slip-resistant flooring."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "19",
  "supported": false
},
{
  "identifier": "ELEVATOR-LIGHT",
  "category": "elevators",
  "title": [
    "مستوى الإضاءة",
    "Elevator illumination"
  ],
  "requirement": [
    "200 لوكس لأدوات التحكم والعتبة والأرضية.",
    "200 lux at controls, threshold and floor."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "20",
  "supported": false
},
{
  "identifier": "ELEVATOR-CALL",
  "category": "elevators",
  "title": [
    "ارتفاع أزرار الاستدعاء",
    "Hall call button height"
  ],
  "requirement": [
    "من 900 إلى 950 ملم فوق الأرضية.",
    "900–950 mm above the floor."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "20",
  "supported": false
},
{
  "identifier": "ELEVATOR-BRAILLE",
  "category": "elevators",
  "title": [
    "علامات برايل",
    "Braille signage"
  ],
  "requirement": [
    "توفير علامات برايل والحروف والأرقام البارزة على أدوات التحكم.",
    "Braille and raised characters on controls."
  ],
  "method": [
    "التحقق البصري والقياس الميداني حسب الاشتراط",
    "Visual inspection and on-site verification as applicable"
  ],
  "page": "20",
  "supported": false
}
]
