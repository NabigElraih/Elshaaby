// Starting catalog. After the first change in the admin, the live catalog is kept in data/catalog.json instead.
export const SEED = {
 "categories": [
  {
   "id": "Fashion",
   "names": {
    "en": "Fashion",
    "fr": "Mode",
    "ar": "الأزياء"
   }
  },
  {
   "id": "Electronics",
   "names": {
    "en": "Electronics",
    "fr": "Électronique",
    "ar": "الإلكترونيات"
   }
  },
  {
   "id": "Home",
   "names": {
    "en": "Home & Decor",
    "fr": "Maison & déco",
    "ar": "المنزل والديكور"
   }
  },
  {
   "id": "Utensils",
   "names": {
    "en": "Kitchen Utensils",
    "fr": "Ustensiles de cuisine",
    "ar": "أدوات المطبخ"
   }
  },
  {
   "id": "Furniture",
   "names": {
    "en": "Furniture",
    "fr": "Meubles",
    "ar": "الأثاث"
   }
  },
  {
   "id": "Toys",
   "names": {
    "en": "Toys",
    "fr": "Jouets",
    "ar": "الألعاب"
   }
  },
  {
   "id": "Beauty",
   "names": {
    "en": "Beauty & Care",
    "fr": "Beauté & soins",
    "ar": "الجمال والعناية"
   }
  },
  {
   "id": "Sports",
   "names": {
    "en": "Sports & Outdoors",
    "fr": "Sport & plein air",
    "ar": "الرياضة والأنشطة الخارجية"
   }
  }
 ],
 "products": [
  {
   "id": 1,
   "cat": "Fashion",
   "g": "Men",
   "usd": 28,
   "sdg": 207000,
   "type": "shirt",
   "col": "#1D3B24",
   "name": {
    "en": "Heavyweight Tee",
    "fr": "T-shirt épais",
    "ar": "تيشيرت سميك"
   },
   "desc": {
    "en": "Thick 240 gsm cotton with a relaxed fit. Softens with every wash.",
    "fr": "Coton épais de 240 g/m², coupe ample. Il s’adoucit à chaque lavage.",
    "ar": "قطن سميك بوزن 240 غ/م² وقصّة مريحة. يزداد نعومة مع كل غسلة."
   },
   "spec": {
    "en": "Sizes S–XXL",
    "fr": "Tailles S–XXL",
    "ar": "المقاسات S–XXL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      },
      {
       "en": "XXL",
       "fr": "XXL",
       "ar": "XXL"
      }
     ]
    }
   ]
  },
  {
   "id": 2,
   "cat": "Fashion",
   "g": "Men",
   "usd": 64,
   "sdg": 473500,
   "type": "hoodie",
   "col": "#4E8F58",
   "name": {
    "en": "Zip Hoodie",
    "fr": "Sweat zippé à capuche",
    "ar": "هودي بسحّاب"
   },
   "desc": {
    "en": "Brushed fleece lining, a roomy hood and two deep pockets.",
    "fr": "Doublure en molleton gratté, grande capuche et deux poches profondes.",
    "ar": "بطانة صوف مبطّنة وقبعة واسعة وجيبان عميقان."
   },
   "spec": {
    "en": "Sizes S–XXL",
    "fr": "Tailles S–XXL",
    "ar": "المقاسات S–XXL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      },
      {
       "en": "XXL",
       "fr": "XXL",
       "ar": "XXL",
       "usd": 3,
       "sdg": 22000
      }
     ]
    },
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Black",
       "fr": "Noir",
       "ar": "أسود"
      },
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      },
      {
       "en": "Gray",
       "fr": "Gris",
       "ar": "رمادي"
      }
     ]
    }
   ]
  },
  {
   "id": 3,
   "cat": "Fashion",
   "g": "Men",
   "usd": 52,
   "sdg": 385000,
   "type": "pants",
   "col": "#FAFAFA",
   "name": {
    "en": "Straight Chinos",
    "fr": "Chino droit",
    "ar": "بنطال تشينو مستقيم"
   },
   "desc": {
    "en": "Stretch cotton twill with a clean straight leg. Dress them up or down.",
    "fr": "Sergé de coton stretch à coupe droite. Se porte habillé ou décontracté.",
    "ar": "قطن تويل مطّاط بقصّة مستقيمة. يناسب الإطلالة الأنيقة والعفوية."
   },
   "spec": {
    "en": "Waist 28–38",
    "fr": "Tour de taille 28–38",
    "ar": "الخصر 28–38"
   },
   "options": [
    {
     "name": {
      "en": "Waist",
      "fr": "Tour de taille",
      "ar": "الخصر"
     },
     "values": [
      {
       "en": "28",
       "fr": "28",
       "ar": "28"
      },
      {
       "en": "30",
       "fr": "30",
       "ar": "30"
      },
      {
       "en": "32",
       "fr": "32",
       "ar": "32"
      },
      {
       "en": "34",
       "fr": "34",
       "ar": "34"
      },
      {
       "en": "36",
       "fr": "36",
       "ar": "36"
      },
      {
       "en": "38",
       "fr": "38",
       "ar": "38"
      }
     ]
    }
   ]
  },
  {
   "id": 4,
   "cat": "Fashion",
   "g": "Men",
   "usd": 96,
   "sdg": 710500,
   "type": "jacket",
   "col": "#2F7A3B",
   "name": {
    "en": "Canvas Work Jacket",
    "fr": "Veste de travail en toile",
    "ar": "جاكيت عمل من الكانفاس"
   },
   "desc": {
    "en": "Sturdy waxed canvas with four pockets and a corduroy collar.",
    "fr": "Toile cirée robuste, quatre poches et col en velours côtelé.",
    "ar": "قماش كانفاس متين مع أربعة جيوب وياقة من الكوردروي."
   },
   "spec": {
    "en": "Sizes S–XXL",
    "fr": "Tailles S–XXL",
    "ar": "المقاسات S–XXL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      },
      {
       "en": "XXL",
       "fr": "XXL",
       "ar": "XXL",
       "usd": 4,
       "sdg": 29500
      }
     ]
    }
   ]
  },
  {
   "id": 5,
   "cat": "Fashion",
   "g": "Women",
   "usd": 72,
   "sdg": 533000,
   "type": "dress",
   "col": "#FAFAFA",
   "name": {
    "en": "Linen Shirt Dress",
    "fr": "Robe chemise en lin",
    "ar": "فستان قميص من الكتان"
   },
   "desc": {
    "en": "Breathable linen with a button front and a belt at the waist.",
    "fr": "Lin respirant, boutonnage devant et ceinture à la taille.",
    "ar": "كتان منعش بأزرار أمامية وحزام عند الخصر."
   },
   "spec": {
    "en": "Sizes XS–XL",
    "fr": "Tailles XS–XL",
    "ar": "المقاسات XS–XL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "XS",
       "fr": "XS",
       "ar": "XS"
      },
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      }
     ]
    }
   ]
  },
  {
   "id": 6,
   "cat": "Fashion",
   "g": "Women",
   "usd": 34,
   "sdg": 251500,
   "type": "shirt",
   "col": "#DEEB93",
   "name": {
    "en": "Ribbed Knit Top",
    "fr": "Haut côtelé en maille",
    "ar": "بلوزة محبوكة مضلّعة"
   },
   "desc": {
    "en": "Stretchy ribbed cotton that sits close to the body. Easy to layer.",
    "fr": "Coton côtelé extensible, près du corps. Facile à superposer.",
    "ar": "قطن مضلّع مرن يلتصق بالجسم. سهل في التنسيق."
   },
   "spec": {
    "en": "Sizes XS–XL",
    "fr": "Tailles XS–XL",
    "ar": "المقاسات XS–XL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "XS",
       "fr": "XS",
       "ar": "XS"
      },
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      }
     ]
    }
   ]
  },
  {
   "id": 7,
   "cat": "Fashion",
   "g": "Women",
   "usd": 48,
   "sdg": 355000,
   "type": "skirt",
   "col": "#1D3B24",
   "name": {
    "en": "Pleated Midi Skirt",
    "fr": "Jupe midi plissée",
    "ar": "تنورة ميدي بطيّات"
   },
   "desc": {
    "en": "Flowing pleats with a soft elastic waist. Falls just below the knee.",
    "fr": "Plis fluides et taille élastique douce. Tombe juste sous le genou.",
    "ar": "طيّات منسدلة وخصر مطاطي ناعم. تصل إلى أسفل الركبة."
   },
   "spec": {
    "en": "Sizes XS–XL",
    "fr": "Tailles XS–XL",
    "ar": "المقاسات XS–XL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "XS",
       "fr": "XS",
       "ar": "XS"
      },
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      }
     ]
    }
   ]
  },
  {
   "id": 8,
   "cat": "Fashion",
   "g": "Women",
   "usd": 58,
   "sdg": 429000,
   "type": "pants",
   "col": "#B9DDB9",
   "name": {
    "en": "Wide-Leg Trousers",
    "fr": "Pantalon large",
    "ar": "بنطال واسع"
   },
   "desc": {
    "en": "High-rise trousers with a wide, drapey leg and side pockets.",
    "fr": "Pantalon taille haute à jambe large et fluide, avec poches latérales.",
    "ar": "بنطال عالي الخصر بساق واسعة منسدلة وجيوب جانبية."
   },
   "spec": {
    "en": "Sizes XS–XL",
    "fr": "Tailles XS–XL",
    "ar": "المقاسات XS–XL"
   },
   "options": [
    {
     "name": {
      "en": "Size",
      "fr": "Taille",
      "ar": "المقاس"
     },
     "values": [
      {
       "en": "XS",
       "fr": "XS",
       "ar": "XS"
      },
      {
       "en": "S",
       "fr": "S",
       "ar": "S"
      },
      {
       "en": "M",
       "fr": "M",
       "ar": "M"
      },
      {
       "en": "L",
       "fr": "L",
       "ar": "L"
      },
      {
       "en": "XL",
       "fr": "XL",
       "ar": "XL"
      }
     ]
    }
   ]
  },
  {
   "id": 9,
   "cat": "Fashion",
   "g": "Kids",
   "usd": 24,
   "sdg": 177500,
   "type": "shirt",
   "col": "#FAFAFA",
   "name": {
    "en": "Kids Cotton Tee",
    "fr": "T-shirt enfant en coton",
    "ar": "تيشيرت أطفال قطني"
   },
   "desc": {
    "en": "Soft organic cotton that holds up to playtime and plenty of washes.",
    "fr": "Coton bio doux, résistant aux jeux et aux nombreux lavages.",
    "ar": "قطن عضوي ناعم يتحمل اللعب والغسل المتكرر."
   },
   "spec": {
    "en": "Ages 3–10",
    "fr": "De 3 à 10 ans",
    "ar": "من 3 إلى 10 سنوات"
   },
   "options": [
    {
     "name": {
      "en": "Age (years)",
      "fr": "Âge (ans)",
      "ar": "العمر (سنوات)"
     },
     "values": [
      {
       "en": "3–4",
       "fr": "3–4",
       "ar": "3–4"
      },
      {
       "en": "5–6",
       "fr": "5–6",
       "ar": "5–6"
      },
      {
       "en": "7–8",
       "fr": "7–8",
       "ar": "7–8"
      },
      {
       "en": "9–10",
       "fr": "9–10",
       "ar": "9–10"
      }
     ]
    }
   ]
  },
  {
   "id": 10,
   "cat": "Fashion",
   "g": "Kids",
   "usd": 38,
   "sdg": 281000,
   "type": "hoodie",
   "col": "#80D180",
   "name": {
    "en": "Kids Pullover Hoodie",
    "fr": "Sweat à capuche enfant",
    "ar": "هودي أطفال"
   },
   "desc": {
    "en": "Cosy fleece hoodie with a kangaroo pocket and a drawstring hood.",
    "fr": "Sweat douillet avec poche kangourou et capuche à cordon.",
    "ar": "هودي صوفي دافئ بجيب أمامي وقبعة بخيط."
   },
   "spec": {
    "en": "Ages 3–10",
    "fr": "De 3 à 10 ans",
    "ar": "من 3 إلى 10 سنوات"
   },
   "options": [
    {
     "name": {
      "en": "Age (years)",
      "fr": "Âge (ans)",
      "ar": "العمر (سنوات)"
     },
     "values": [
      {
       "en": "3–4",
       "fr": "3–4",
       "ar": "3–4"
      },
      {
       "en": "5–6",
       "fr": "5–6",
       "ar": "5–6"
      },
      {
       "en": "7–8",
       "fr": "7–8",
       "ar": "7–8"
      },
      {
       "en": "9–10",
       "fr": "9–10",
       "ar": "9–10"
      }
     ]
    }
   ]
  },
  {
   "id": 11,
   "cat": "Fashion",
   "g": "Kids",
   "usd": 29,
   "sdg": 214500,
   "type": "pants",
   "col": "#4E8F58",
   "name": {
    "en": "Kids Joggers",
    "fr": "Jogging enfant",
    "ar": "بنطال رياضي للأطفال"
   },
   "desc": {
    "en": "Stretchy joggers with reinforced knees and an adjustable waist.",
    "fr": "Jogging extensible avec genoux renforcés et taille ajustable.",
    "ar": "بنطال رياضي مطّاط بركب معزّزة وخصر قابل للتعديل."
   },
   "spec": {
    "en": "Ages 3–10",
    "fr": "De 3 à 10 ans",
    "ar": "من 3 إلى 10 سنوات"
   },
   "options": [
    {
     "name": {
      "en": "Age (years)",
      "fr": "Âge (ans)",
      "ar": "العمر (سنوات)"
     },
     "values": [
      {
       "en": "3–4",
       "fr": "3–4",
       "ar": "3–4"
      },
      {
       "en": "5–6",
       "fr": "5–6",
       "ar": "5–6"
      },
      {
       "en": "7–8",
       "fr": "7–8",
       "ar": "7–8"
      },
      {
       "en": "9–10",
       "fr": "9–10",
       "ar": "9–10"
      }
     ]
    }
   ]
  },
  {
   "id": 12,
   "cat": "Fashion",
   "g": "Kids",
   "usd": 32,
   "sdg": 237000,
   "type": "dress",
   "col": "#DEEB93",
   "name": {
    "en": "Kids Play Dress",
    "fr": "Robe de jeu enfant",
    "ar": "فستان لعب للأطفال"
   },
   "desc": {
    "en": "Easy cotton dress with room to run, climb and twirl.",
    "fr": "Robe en coton facile à vivre, pour courir, grimper et tourner.",
    "ar": "فستان قطني مريح للجري والتسلّق والدوران."
   },
   "spec": {
    "en": "Ages 3–10",
    "fr": "De 3 à 10 ans",
    "ar": "من 3 إلى 10 سنوات"
   },
   "options": [
    {
     "name": {
      "en": "Age (years)",
      "fr": "Âge (ans)",
      "ar": "العمر (سنوات)"
     },
     "values": [
      {
       "en": "3–4",
       "fr": "3–4",
       "ar": "3–4"
      },
      {
       "en": "5–6",
       "fr": "5–6",
       "ar": "5–6"
      },
      {
       "en": "7–8",
       "fr": "7–8",
       "ar": "7–8"
      },
      {
       "en": "9–10",
       "fr": "9–10",
       "ar": "9–10"
      }
     ]
    }
   ]
  },
  {
   "id": 13,
   "cat": "Electronics",
   "usd": 89,
   "sdg": 658500,
   "type": "headphones",
   "col": "#1D3B24",
   "name": {
    "en": "Wireless Headphones",
    "fr": "Casque sans fil",
    "ar": "سماعات رأس لاسلكية"
   },
   "desc": {
    "en": "Active noise cancelling, 40-hour battery and crisp sound. Folds flat to slip into a bag.",
    "fr": "Réduction de bruit active, 40 h d’autonomie et un son net. Se plie pour se glisser dans un sac.",
    "ar": "عزل نشط للضوضاء وبطارية تدوم 40 ساعة وصوت نقي. تُطوى بسهولة لتناسب الحقيبة."
   },
   "spec": {
    "en": "Bluetooth 5.3 · 40 h",
    "fr": "Bluetooth 5.3 · 40 h",
    "ar": "بلوتوث 5.3 · 40 ساعة"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Black",
       "fr": "Noir",
       "ar": "أسود"
      },
      {
       "en": "Silver",
       "fr": "Argent",
       "ar": "فضي"
      },
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      }
     ]
    }
   ]
  },
  {
   "id": 14,
   "cat": "Electronics",
   "usd": 74,
   "sdg": 547500,
   "type": "watch",
   "col": "#2F7A3B",
   "name": {
    "en": "Smart Watch",
    "fr": "Montre connectée",
    "ar": "ساعة ذكية"
   },
   "desc": {
    "en": "Tracks heart rate, sleep and workouts, with a battery that lasts a full week.",
    "fr": "Suivi du rythme cardiaque, du sommeil et des séances. Une semaine d’autonomie.",
    "ar": "تتبّع نبض القلب والنوم والتمارين، وبطارية تدوم أسبوعًا."
   },
   "spec": {
    "en": "Water-resistant · 7-day battery",
    "fr": "Étanche · 7 jours d’autonomie",
    "ar": "مقاومة للماء · بطارية 7 أيام"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Black",
       "fr": "Noir",
       "ar": "أسود"
      },
      {
       "en": "Silver",
       "fr": "Argent",
       "ar": "فضي",
       "usd": 10,
       "sdg": 74000
      }
     ]
    }
   ]
  },
  {
   "id": 15,
   "cat": "Electronics",
   "usd": 52,
   "sdg": 385000,
   "type": "speaker",
   "col": "#4E8F58",
   "name": {
    "en": "Bluetooth Speaker",
    "fr": "Enceinte Bluetooth",
    "ar": "مكبّر صوت بلوتوث"
   },
   "desc": {
    "en": "Powerful, splash-resistant sound with 12 hours of non-stop playback.",
    "fr": "Un son puissant, résistant aux éclaboussures, avec 12 heures d’écoute en continu.",
    "ar": "صوت قوي مقاوم للرذاذ مع 12 ساعة من التشغيل المتواصل."
   },
   "spec": {
    "en": "Water-resistant · 12 h",
    "fr": "Étanche · 12 h",
    "ar": "مقاوم للماء · 12 ساعة"
   }
  },
  {
   "id": 16,
   "cat": "Electronics",
   "usd": 36,
   "sdg": 266500,
   "type": "bank",
   "col": "#80D180",
   "name": {
    "en": "Power Bank 20,000 mAh",
    "fr": "Batterie externe 20 000 mAh",
    "ar": "شاحن متنقل 20,000 مللي أمبير"
   },
   "desc": {
    "en": "Charge two devices at once with USB-C fast charging.",
    "fr": "Recharge deux appareils à la fois grâce à la charge rapide USB-C.",
    "ar": "اشحن جهازين معًا بالشحن السريع عبر USB-C."
   },
   "spec": {
    "en": "USB-C fast charge",
    "fr": "Charge rapide USB-C",
    "ar": "شحن سريع USB-C"
   }
  },
  {
   "id": 17,
   "cat": "Home",
   "usd": 34,
   "sdg": 251500,
   "type": "mug",
   "col": "#80D180",
   "name": {
    "en": "Stoneware Mug Set",
    "fr": "Set de 4 mugs en grès",
    "ar": "طقم 4 أكواب من الفخار"
   },
   "desc": {
    "en": "Hand-glazed stoneware mugs that are microwave and dishwasher safe.",
    "fr": "Mugs en grès émaillé à la main, adaptés au micro-ondes et au lave-vaisselle.",
    "ar": "أكواب فخارية مطلية يدويًا وآمنة للميكروويف وغسالة الأطباق."
   },
   "spec": {
    "en": "Set of 4 · 350 ml",
    "fr": "Lot de 4 · 350 ml",
    "ar": "طقم من 4 · 350 مل"
   }
  },
  {
   "id": 18,
   "cat": "Home",
   "usd": 19,
   "sdg": 140500,
   "type": "candle",
   "col": "#DEEB93",
   "name": {
    "en": "Soy Wax Candle",
    "fr": "Bougie parfumée à la cire de soja",
    "ar": "شمعة معطّرة بشمع الصويا"
   },
   "desc": {
    "en": "Natural soy wax and a cotton wick with a soft scent that fills the room.",
    "fr": "Cire de soja naturelle et mèche en coton. Un parfum doux qui remplit la pièce.",
    "ar": "شمع صويا طبيعي وفتيل قطني، برائحة هادئة تملأ المكان."
   },
   "spec": {
    "en": "50 h burn time",
    "fr": "50 h de combustion",
    "ar": "احتراق 50 ساعة"
   }
  },
  {
   "id": 19,
   "cat": "Home",
   "usd": 58,
   "sdg": 429000,
   "type": "blanket",
   "col": "#4E8F58",
   "name": {
    "en": "Linen Throw Blanket",
    "fr": "Plaid en lin",
    "ar": "بطانية كتان خفيفة"
   },
   "desc": {
    "en": "A light, breathable throw with small tassels for the sofa or the bed.",
    "fr": "Un plaid léger et respirant avec de petites franges, pour le canapé ou le lit.",
    "ar": "بطانية خفيفة وقابلة للتهوية بأهداب صغيرة، للأريكة أو السرير."
   },
   "spec": {
    "en": "130 × 170 cm",
    "fr": "130 × 170 cm",
    "ar": "130 × 170 سم"
   }
  },
  {
   "id": 20,
   "cat": "Home",
   "usd": 26,
   "sdg": 192500,
   "type": "jar",
   "col": "#2F7A3B",
   "name": {
    "en": "Glass Storage Jars",
    "fr": "Bocaux de rangement en verre (3)",
    "ar": "برطمانات تخزين زجاجية (3)"
   },
   "desc": {
    "en": "Airtight lidded jars that keep food fresh and your kitchen tidy.",
    "fr": "Bocaux hermétiques avec couvercle pour garder vos denrées fraîches et bien rangées.",
    "ar": "برطمانات محكمة الإغلاق تحافظ على طازجية الطعام وترتيب المطبخ."
   },
   "spec": {
    "en": "Set of 3",
    "fr": "Lot de 3",
    "ar": "طقم من 3"
   }
  },
  {
   "id": 21,
   "cat": "Beauty",
   "usd": 32,
   "sdg": 237000,
   "type": "dropper",
   "col": "#2F7A3B",
   "name": {
    "en": "Hydrating Face Serum",
    "fr": "Sérum visage hydratant",
    "ar": "سيروم مرطّب للوجه"
   },
   "desc": {
    "en": "Hyaluronic acid and vitamin E for soft, glowing skin.",
    "fr": "Acide hyaluronique et vitamine E pour une peau douce et éclatante.",
    "ar": "حمض الهيالورونيك وفيتامين E لبشرة ناعمة ومشرقة."
   },
   "spec": {
    "en": "30 ml",
    "fr": "30 ml",
    "ar": "30 مل"
   }
  },
  {
   "id": 22,
   "cat": "Beauty",
   "usd": 24,
   "sdg": 177500,
   "type": "bottle",
   "col": "#80D180",
   "name": {
    "en": "Argan Hair Oil",
    "fr": "Huile d’argan pour cheveux",
    "ar": "زيت أرغان للشعر"
   },
   "desc": {
    "en": "A light oil that nourishes, tames frizz and adds shine.",
    "fr": "Huile légère qui nourrit, discipline les frisottis et apporte de la brillance.",
    "ar": "زيت خفيف يغذّي الشعر ويكبح التجعد ويمنح لمعانًا."
   },
   "spec": {
    "en": "100 ml",
    "fr": "100 ml",
    "ar": "100 مل"
   }
  },
  {
   "id": 23,
   "cat": "Beauty",
   "usd": 14,
   "sdg": 103500,
   "type": "tube",
   "col": "#DEEB93",
   "name": {
    "en": "Rose Hand Cream",
    "fr": "Crème mains à la rose",
    "ar": "كريم يدين بالورد"
   },
   "desc": {
    "en": "A rich, non-greasy cream that keeps hands soft all day.",
    "fr": "Une crème riche et non grasse qui hydrate toute la journée.",
    "ar": "كريم غني غير دهني يرطّب يديك طوال اليوم."
   },
   "spec": {
    "en": "75 ml",
    "fr": "75 ml",
    "ar": "75 مل"
   }
  },
  {
   "id": 24,
   "cat": "Beauty",
   "usd": 18,
   "sdg": 133000,
   "type": "brush",
   "col": "#1D3B24",
   "name": {
    "en": "Soft Bristle Hair Brush",
    "fr": "Brosse à cheveux à poils souples",
    "ar": "فرشاة شعر ناعمة"
   },
   "desc": {
    "en": "Detangles gently without pulling, suitable for every hair type.",
    "fr": "Démêle en douceur sans casser les cheveux. Idéale pour tous types de cheveux.",
    "ar": "تفكّ التشابك بلطف دون تقصّف الشعر، مناسبة لجميع أنواع الشعر."
   },
   "spec": {
    "en": "Detangling",
    "fr": "Démêlante",
    "ar": "لفكّ التشابك"
   }
  },
  {
   "id": 25,
   "cat": "Sports",
   "usd": 38,
   "sdg": 281000,
   "type": "mat",
   "col": "#2F7A3B",
   "name": {
    "en": "Non-slip Yoga Mat",
    "fr": "Tapis de yoga antidérapant",
    "ar": "سجادة يوغا غير قابلة للانزلاق"
   },
   "desc": {
    "en": "A thick, comfortable mat with a non-slip surface and carry strap.",
    "fr": "Tapis épais et confortable avec une surface antidérapante et une sangle de transport.",
    "ar": "سجادة سميكة ومريحة بسطح مانع للانزلاق وحزام للحمل."
   },
   "spec": {
    "en": "6 mm thick",
    "fr": "6 mm d’épaisseur",
    "ar": "سماكة 6 مم"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      },
      {
       "en": "Gray",
       "fr": "Gris",
       "ar": "رمادي"
      },
      {
       "en": "Black",
       "fr": "Noir",
       "ar": "أسود"
      }
     ]
    }
   ]
  },
  {
   "id": 26,
   "cat": "Sports",
   "usd": 29,
   "sdg": 214500,
   "type": "flask",
   "col": "#4E8F58",
   "name": {
    "en": "Insulated Water Bottle",
    "fr": "Gourde isotherme",
    "ar": "زجاجة ماء معزولة"
   },
   "desc": {
    "en": "Double-wall stainless steel keeps drinks cold for 24 hours or hot for 12.",
    "fr": "Acier inoxydable à double paroi : froid pendant 24 h, chaud pendant 12 h.",
    "ar": "فولاذ مقاوم للصدأ مزدوج الجدار: يحفظ البرودة 24 ساعة والحرارة 12 ساعة."
   },
   "spec": {
    "en": "750 ml",
    "fr": "750 ml",
    "ar": "750 مل"
   }
  },
  {
   "id": 27,
   "cat": "Sports",
   "usd": 69,
   "sdg": 510500,
   "type": "dumbbell",
   "col": "#1D3B24",
   "name": {
    "en": "Adjustable Dumbbell Pair",
    "fr": "Paire d’haltères réglables",
    "ar": "زوج دمبل قابل للتعديل"
   },
   "desc": {
    "en": "Change the weight from 2 to 10 kg in seconds. Easy to store.",
    "fr": "Réglez le poids de 2 à 10 kg en quelques secondes. Se range facilement.",
    "ar": "غيّر الوزن من 2 إلى 10 كغ في ثوانٍ، وسهل التخزين."
   },
   "spec": {
    "en": "2–10 kg",
    "fr": "2 à 10 kg",
    "ar": "من 2 إلى 10 كغ"
   }
  },
  {
   "id": 28,
   "cat": "Sports",
   "usd": 46,
   "sdg": 340500,
   "type": "backpack",
   "col": "#80D180",
   "name": {
    "en": "Everyday Backpack",
    "fr": "Sac à dos du quotidien",
    "ar": "حقيبة ظهر يومية"
   },
   "desc": {
    "en": "Water-resistant pack with a laptop sleeve and padded straps.",
    "fr": "Sac résistant à l’eau avec poche pour ordinateur portable et bretelles rembourrées.",
    "ar": "حقيبة مقاومة للماء بجيب للابتوب وأحزمة مبطّنة."
   },
   "spec": {
    "en": "25 L",
    "fr": "25 L",
    "ar": "25 لتر"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Black",
       "fr": "Noir",
       "ar": "أسود"
      },
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      },
      {
       "en": "Gray",
       "fr": "Gris",
       "ar": "رمادي"
      }
     ]
    }
   ]
  },
  {
   "id": 29,
   "cat": "Utensils",
   "usd": 19,
   "sdg": 140500,
   "type": "spatula",
   "col": "#2F7A3B",
   "name": {
    "en": "Silicone Spatula Set",
    "fr": "Set de spatules en silicone",
    "ar": "طقم ملاعق سيليكون"
   },
   "desc": {
    "en": "Heat-resistant silicone heads on sturdy handles. Three useful sizes.",
    "fr": "Têtes en silicone résistantes à la chaleur sur des manches solides. Trois tailles.",
    "ar": "رؤوس سيليكون مقاومة للحرارة بمقابض متينة. ثلاثة أحجام."
   },
   "spec": {
    "en": "Set of 3",
    "fr": "Lot de 3",
    "ar": "طقم من 3"
   }
  },
  {
   "id": 30,
   "cat": "Utensils",
   "usd": 12,
   "sdg": 89000,
   "type": "whisk",
   "col": "#80D180",
   "name": {
    "en": "Stainless Steel Whisk",
    "fr": "Fouet en inox",
    "ar": "مضرب بيض من الستانلس"
   },
   "desc": {
    "en": "Balloon whisk with a comfortable non-slip handle for sauces, eggs and batter.",
    "fr": "Fouet à ballon avec manche antidérapant pour sauces, œufs et pâtes.",
    "ar": "مضرب بمقبض مريح غير قابل للانزلاق للصلصات والبيض والعجين."
   },
   "spec": {
    "en": "28 cm",
    "fr": "28 cm",
    "ar": "28 سم"
   }
  },
  {
   "id": 31,
   "cat": "Utensils",
   "usd": 42,
   "sdg": 311000,
   "type": "pan",
   "col": "#1D3B24",
   "name": {
    "en": "Non-stick Frying Pan",
    "fr": "Poêle antiadhésive",
    "ar": "مقلاة غير لاصقة"
   },
   "desc": {
    "en": "Even-heating aluminium pan with a durable non-stick coating. Works on all hobs.",
    "fr": "Poêle en aluminium à chauffe homogène et revêtement antiadhésif durable. Tous feux.",
    "ar": "مقلاة ألمنيوم تسخّن بالتساوي بطبقة غير لاصقة متينة وتناسب جميع المواقد."
   },
   "spec": {
    "en": "28 cm",
    "fr": "28 cm",
    "ar": "28 سم"
   }
  },
  {
   "id": 32,
   "cat": "Utensils",
   "usd": 54,
   "sdg": 399500,
   "type": "cutlery",
   "col": "#4E8F58",
   "name": {
    "en": "Cutlery Set, 24 Pieces",
    "fr": "Ménagère 24 pièces",
    "ar": "طقم أدوات مائدة 24 قطعة"
   },
   "desc": {
    "en": "Mirror-polished stainless steel knives, forks and spoons for six people.",
    "fr": "Couteaux, fourchettes et cuillères en inox poli miroir pour six personnes.",
    "ar": "سكاكين وشوك وملاعق من الستانلس اللامع تكفي ستة أشخاص."
   },
   "spec": {
    "en": "24 pieces",
    "fr": "24 pièces",
    "ar": "24 قطعة"
   }
  },
  {
   "id": 33,
   "cat": "Furniture",
   "usd": 249,
   "sdg": 1842500,
   "type": "chair",
   "col": "#2F7A3B",
   "name": {
    "en": "Accent Armchair",
    "fr": "Fauteuil d’appoint",
    "ar": "كرسي بذراعين"
   },
   "desc": {
    "en": "Curved back, soft cushion and solid wood legs. A comfortable corner piece.",
    "fr": "Dossier arrondi, coussin moelleux et pieds en bois massif. Un coin confortable.",
    "ar": "ظهر منحنٍ ووسادة ناعمة وأرجل من الخشب الصلب. ركن مريح لمنزلك."
   },
   "spec": {
    "en": "Seat height 45 cm",
    "fr": "Hauteur d’assise 45 cm",
    "ar": "ارتفاع المقعد 45 سم"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Gray",
       "fr": "Gris",
       "ar": "رمادي"
      },
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      },
      {
       "en": "Beige",
       "fr": "Beige",
       "ar": "بيج",
       "usd": 20,
       "sdg": 148000
      }
     ]
    }
   ]
  },
  {
   "id": 34,
   "cat": "Furniture",
   "usd": 169,
   "sdg": 1250500,
   "type": "table",
   "col": "#80D180",
   "name": {
    "en": "Oak Coffee Table",
    "fr": "Table basse en chêne",
    "ar": "طاولة قهوة من البلوط"
   },
   "desc": {
    "en": "Solid oak top with a lower shelf for books and magazines.",
    "fr": "Plateau en chêne massif avec étagère basse pour livres et magazines.",
    "ar": "سطح من خشب البلوط الصلب مع رف سفلي للكتب والمجلات."
   },
   "spec": {
    "en": "90 × 50 cm",
    "fr": "90 × 50 cm",
    "ar": "90 × 50 سم"
   }
  },
  {
   "id": 35,
   "cat": "Furniture",
   "usd": 89,
   "sdg": 658500,
   "type": "lamp",
   "col": "#4E8F58",
   "name": {
    "en": "Floor Lamp",
    "fr": "Lampadaire",
    "ar": "مصباح أرضي"
   },
   "desc": {
    "en": "Slim steel stand and a soft fabric shade that gives a warm glow.",
    "fr": "Pied en acier fin et abat-jour en tissu qui diffuse une lumière chaleureuse.",
    "ar": "قاعدة معدنية نحيفة وشاشة قماشية تمنح ضوءًا دافئًا."
   },
   "spec": {
    "en": "160 cm tall",
    "fr": "160 cm de haut",
    "ar": "ارتفاع 160 سم"
   }
  },
  {
   "id": 36,
   "cat": "Furniture",
   "usd": 599,
   "sdg": 4432500,
   "type": "sofa",
   "col": "#1D3B24",
   "name": {
    "en": "Two-seat Sofa",
    "fr": "Canapé 2 places",
    "ar": "أريكة بمقعدين"
   },
   "desc": {
    "en": "Deep cushions and a sturdy frame. Removable, washable covers.",
    "fr": "Coussins profonds et structure solide. Housses amovibles et lavables.",
    "ar": "وسائد عميقة وهيكل متين مع أغطية قابلة للإزالة والغسل."
   },
   "spec": {
    "en": "170 cm wide",
    "fr": "170 cm de large",
    "ar": "عرض 170 سم"
   },
   "options": [
    {
     "name": {
      "en": "Color",
      "fr": "Couleur",
      "ar": "اللون"
     },
     "values": [
      {
       "en": "Gray",
       "fr": "Gris",
       "ar": "رمادي"
      },
      {
       "en": "Navy",
       "fr": "Bleu marine",
       "ar": "كحلي"
      }
     ]
    }
   ]
  },
  {
   "id": 37,
   "cat": "Toys",
   "usd": 24,
   "sdg": 177500,
   "type": "teddy",
   "col": "#80D180",
   "name": {
    "en": "Plush Teddy Bear",
    "fr": "Ourson en peluche",
    "ar": "دبدوب قطيفة"
   },
   "desc": {
    "en": "Super-soft and cuddly, safe for babies from birth. Machine washable.",
    "fr": "Ultra doux et câlin, sûr dès la naissance. Lavable en machine.",
    "ar": "ناعم جدًا ومحبب، آمن للأطفال منذ الولادة وقابل للغسل في الغسالة."
   },
   "spec": {
    "en": "35 cm",
    "fr": "35 cm",
    "ar": "35 سم"
   }
  },
  {
   "id": 38,
   "cat": "Toys",
   "usd": 29,
   "sdg": 214500,
   "type": "blocks",
   "col": "#2F7A3B",
   "name": {
    "en": "Wooden Building Blocks",
    "fr": "Cubes de construction en bois",
    "ar": "مكعبات بناء خشبية"
   },
   "desc": {
    "en": "Fifty smooth beechwood blocks in different shapes that build imagination.",
    "fr": "Cinquante cubes en hêtre lisse de formes variées pour stimuler l’imagination.",
    "ar": "خمسون مكعبًا من خشب الزان الناعم بأشكال مختلفة تنمّي الخيال."
   },
   "spec": {
    "en": "50 pieces",
    "fr": "50 pièces",
    "ar": "50 قطعة"
   }
  },
  {
   "id": 39,
   "cat": "Toys",
   "usd": 19,
   "sdg": 140500,
   "type": "toycar",
   "col": "#4E8F58",
   "name": {
    "en": "Toy Racing Car",
    "fr": "Voiture de course jouet",
    "ar": "سيارة سباق لعبة"
   },
   "desc": {
    "en": "Sturdy pull-back car with rubber wheels and bright detailing.",
    "fr": "Voiture à rétrofriction robuste avec roues en caoutchouc.",
    "ar": "سيارة متينة بخاصية السحب والانطلاق وعجلات مطاطية."
   },
   "spec": {
    "en": "Ages 3+",
    "fr": "Dès 3 ans",
    "ar": "من 3 سنوات"
   }
  },
  {
   "id": 40,
   "cat": "Toys",
   "usd": 16,
   "sdg": 118500,
   "type": "ball",
   "col": "#80D180",
   "name": {
    "en": "Soft Play Ball Set",
    "fr": "Set de balles souples",
    "ar": "طقم كرات لعب ناعمة"
   },
   "desc": {
    "en": "Six soft, bouncy balls that are gentle indoors and easy to grip.",
    "fr": "Six balles souples et rebondissantes, douces à l’intérieur et faciles à saisir.",
    "ar": "ست كرات ناعمة مرتدة، لطيفة داخل البيت وسهلة الإمساك."
   },
   "spec": {
    "en": "Set of 6",
    "fr": "Lot de 6",
    "ar": "طقم من 6"
   }
  },
  {
   "id": 41,
   "cat": "Home",
   "usd": 22,
   "sdg": 163000,
   "type": "pillow",
   "col": "#2F7A3B",
   "name": {
    "en": "Velvet Cushion",
    "fr": "Coussin en velours",
    "ar": "وسادة مخمل"
   },
   "desc": {
    "en": "Soft velvet cover with a plump, feather-free insert.",
    "fr": "Housse en velours doux avec garnissage moelleux sans plumes.",
    "ar": "غطاء مخملي ناعم وحشوة مريحة خالية من الريش."
   },
   "spec": {
    "en": "45 × 45 cm",
    "fr": "45 × 45 cm",
    "ar": "45 × 45 سم"
   }
  },
  {
   "id": 42,
   "cat": "Home",
   "usd": 34,
   "sdg": 251500,
   "type": "clock",
   "col": "#DEEB93",
   "name": {
    "en": "Minimal Wall Clock",
    "fr": "Horloge murale minimaliste",
    "ar": "ساعة حائط بسيطة"
   },
   "desc": {
    "en": "Silent sweep movement and a clean face that suits any room.",
    "fr": "Mouvement silencieux et cadran épuré qui s’accorde à toutes les pièces.",
    "ar": "حركة صامتة وواجهة أنيقة تناسب أي غرفة."
   },
   "spec": {
    "en": "30 cm",
    "fr": "30 cm",
    "ar": "30 سم"
   }
  },
  {
   "id": 43,
   "cat": "Home",
   "usd": 28,
   "sdg": 207000,
   "type": "vase",
   "col": "#4E8F58",
   "name": {
    "en": "Ceramic Vase",
    "fr": "Vase en céramique",
    "ar": "مزهرية سيراميك"
   },
   "desc": {
    "en": "Hand-finished ceramic vase with a soft glaze, for fresh or dried flowers.",
    "fr": "Vase en céramique à la glaçure douce, pour fleurs fraîches ou séchées.",
    "ar": "مزهرية سيراميك بلمسة طلاء ناعمة للزهور الطازجة أو المجففة."
   },
   "spec": {
    "en": "24 cm tall",
    "fr": "24 cm de haut",
    "ar": "ارتفاع 24 سم"
   }
  }
 ]
};

// Picture styles an admin can choose for a product.
export const SHAPES = ["shirt","hoodie","pants","dress","jacket","skirt","headphones","watch","speaker","bank","mug","candle","blanket","jar","dropper","bottle","tube","brush","mat","flask","dumbbell","backpack","teddy","blocks","toycar","ball","spatula","whisk","pan","cutlery","chair","table","lamp","sofa","pillow","clock","vase","box"];
