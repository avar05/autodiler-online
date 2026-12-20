// Справочник марок, моделей, цветов, годов, АКПП/DSG/CVT и расшифровка VIN
// Используется в заказ-нарядах, карточках клиентов и записи на ремонт.

export const CAR_CATALOG = {
  "Toyota": ["Camry", "Corolla", "RAV4", "Land Cruiser 200", "Land Cruiser 300", "Land Cruiser Prado", "Highlander", "CH-R", "C-HR", "Avensis", "Auris", "Yaris", "Alphard", "Venza", "Fortuner", "Hilux", "Tundra", "Sequoia", "Prius", "Crown", "Mark X", "Harrier", "Sienna"],
  "Lexus": ["RX", "NX", "LX", "GX", "ES", "IS", "GS", "LS", "UX", "CT", "RC"],
  "BMW": ["1 Series", "2 Series", "3 Series", "4 Series", "5 Series", "6 Series", "7 Series", "8 Series", "X1", "X2", "X3", "X4", "X5", "X6", "X7", "XM", "Z4"],
  "Mercedes-Benz": ["A-Class", "B-Class", "C-Class", "CLA", "CLS", "E-Class", "S-Class", "GLA", "GLB", "GLC", "GLE", "GLS", "GLK", "ML-Class", "GL-Class", "G-Class", "V-Class", "Vito", "Sprinter"],
  "Volkswagen": ["Polo", "Golf", "Jetta", "Passat", "Passat CC", "Arteon", "Tiguan", "Touareg", "Teramont", "Taos", "Caddy", "Multivan", "Transporter", "Caravelle", "Amarok", "Touran", "Scirocco"],
  "Audi": ["A1", "A3", "A4", "A5", "A6", "A7", "A8", "Q2", "Q3", "Q5", "Q7", "Q8", "TT", "e-tron"],
  "Skoda": ["Octavia", "Rapid", "Superb", "Kodiaq", "Karoq", "Yeti", "Fabia", "Roomster", "Scala", "Kamiq"],
  "Porsche": ["Cayenne", "Macan", "Panamera", "911", "Boxster", "Cayman", "Taycan"],
  "Kia": ["Rio", "Ceed", "Cerato", "K5", "Optima", "Sportage", "Sorento", "Seltos", "Soul", "Picanto", "Stinger", "Mohave", "Carnival", "K3", "K7", "K8", "Stonic", "Venga"],
  "Hyundai": ["Solaris", "Elantra", "Sonata", "Creta", "Tucson", "Santa Fe", "Palisade", "i20", "i30", "i40", "ix35", "Staria", "H-1", "Grand Starex", "Getz", "Accent", "Avante", "Venue"],
  "Genesis": ["G70", "G80", "G90", "GV70", "GV80", "GV60"],
  "Nissan": ["Qashqai", "X-Trail", "Juke", "Murano", "Pathfinder", "Patrol", "Teana", "Almera", "Tiida", "Note", "Sentra", "Terrano", "Navara", "Micra", "Leaf"],
  "Infiniti": ["FX35", "FX37", "FX50", "QX50", "QX55", "QX60", "QX70", "QX80", "Q50", "Q60", "Q70", "G25", "G35", "G37", "M37", "EX25", "EX35"],
  "Mitsubishi": ["Outlander", "ASX", "Lancer", "Pajero", "Pajero Sport", "Eclipse Cross", "L200", "Colt", "Galant", "Delica"],
  "Mazda": ["3", "6", "CX-3", "CX-30", "CX-5", "CX-7", "CX-9", "CX-50", "CX-60", "2", "5", "BT-50"],
  "Honda": ["CR-V", "Civic", "Accord", "HR-V", "Pilot", "Jazz", "Fit", "Stepwgn", "Freed", "Odyssey", "Vezel", "Crosstour"],
  "Subaru": ["Forester", "Outback", "XV", "Crosstrek", "Impreza", "Legacy", "WRX", "Tribeca", "Levorg"],
  "Suzuki": ["Vitara", "Grand Vitara", "SX4", "Jimny", "Swift", "Ignis", "Baleno"],
  "Ford": ["Focus", "Mondeo", "Kuga", "Explorer", "Fiesta", "EcoSport", "Fusion", "Mustang", "Transit", "S-MAX", "Galaxy", "Edge", "Escape", "Maverick", "Ranger", "F-150"],
  "Chevrolet": ["Cruze", "Aveo", "Lacetti", "Captiva", "Orlando", "Tahoe", "TrailBlazer", "Traverse", "Malibu", "Cobalt", "Spark", "Epica", "Camaro", "Niva", "Equinox", "Suburban"],
  "Cadillac": ["Escalade", "XT4", "XT5", "XT6", "SRX", "CTS", "ATS", "CT4", "CT5"],
  "Jeep": ["Grand Cherokee", "Cherokee", "Wrangler", "Compass", "Renegade", "Liberty", "Commander"],
  "Dodge": ["RAM", "Charger", "Challenger", "Durango", "Journey", "Caliber", "Nitro"],
  "Chrysler": ["300C", "Pacifica", "Voyager", "Town & Country", "Sebring", "PT Cruiser"],
  "Renault": ["Logan", "Sandero", "Duster", "Kaptur", "Arkana", "Megane", "Fluence", "Koleos", "Scenic", "Laguna", "Clio", "Kangoo", "Master", "Trafic"],
  "Peugeot": ["206", "207", "208", "307", "308", "407", "408", "508", "2008", "3008", "4007", "4008", "5008", "Partner", "Traveller", "Boxer"],
  "Citroen": ["C3", "C4", "C4 Aircross", "C4 Picasso", "C5", "C5 Aircross", "Berlingo", "SpaceTourer", "Jumpy", "Jumper", "DS4", "DS5"],
  "Volvo": ["XC60", "XC90", "XC40", "XC70", "S60", "S80", "S90", "S40", "V40", "V60", "V70", "V90"],
  "Land Rover": ["Range Rover", "Range Rover Sport", "Range Rover Velar", "Range Rover Evoque", "Discovery", "Discovery Sport", "Freelander", "Defender"],
  "Jaguar": ["XF", "XE", "XJ", "F-Pace", "E-Pace", "I-Pace", "F-Type"],
  "Opel": ["Astra", "Insignia", "Mokka", "Corsa", "Zafira", "Antara", "Meriva", "Vectra", "Grandland X", "Crossland X"],
  "Lada": ["Vesta", "Granta", "Largus", "XRAY", "Niva Travel", "Niva Legend", "Priora", "Kalina", "Aura", "Iskra"],
  "ГАЗ": ["Газель Next", "Газель Бизнес", "Соболь", "Соболь NN", "Валдай", "Волга"],
  "УАЗ": ["Патриот", "Пикап", "Профи", "Хантер", "Буханка"],
  "Chery": ["Tiggo 4", "Tiggo 4 Pro", "Tiggo 7", "Tiggo 7 Pro", "Tiggo 7 Pro Max", "Tiggo 8", "Tiggo 8 Pro", "Tiggo 8 Pro Max", "Tiggo 9", "Arrizo 8"],
  "Exeed": ["LX", "TXL", "VX", "RX"],
  "Omoda": ["C5", "S5", "S5 GT"],
  "Jaecoo": ["J7", "J8"],
  "Jetour": ["Dashing", "X70 Plus", "X90 Plus", "T2"],
  "Geely": ["Coolray", "Monjaro", "Tugella", "Atlas", "Atlas Pro", "Emgrand", "Okavango", "Preface", "Cityray", "EX5"],
  "Belgee": ["X50", "X70", "S50"],
  "Haval": ["Jolion", "F7", "F7x", "Dargo", "H3", "H5", "H6", "H9", "M6"],
  "Tank": ["300", "400", "500", "700"],
  "Changan": ["CS35 Plus", "CS55 Plus", "CS75 Plus", "CS95", "UNI-K", "UNI-T", "UNI-V", "Alsvin", "Eado Plus", "Lamore", "Hunter Plus"],
  "GAC": ["GS3", "GS4", "GS8", "M8", "Empow"],
  "Voyah": ["Free", "Dream", "Passion"],
  "Li Auto": ["L6", "L7", "L8", "L9", "Mega"],
  "Zeekr": ["001", "007", "009", "X", "7X"],
  "BYD": ["Song Plus", "Han", "Tang", "Yuan Plus", "Seal", "Dolphin", "Qin Plus"],
  "Hongqi": ["H5", "H9", "HS5", "HS7", "E-HS9"],
  "Dongfeng": ["580", "DF6", "Shine Max", "Mage", "Huge"],
  "FAW": ["Bestune T77", "Bestune T55", "Bestune T99", "Bestune B70"],
  "BAIC": ["U5 Plus", "X35", "X55", "X7", "X75", "BJ40"],
  "Kaiyi": ["E5", "X3", "X3 Pro", "X7 Kunlun"],
  "Moskvich": ["3", "3e", "6", "8"],
  "SsangYong": ["Actyon", "Kyron", "Rexton", "Tivoli", "Korando", "Stavic"],
  "Mini": ["Cooper", "Countryman", "Clubman", "Paceman"],
  "Fiat": ["Ducato", "Doblo", "500", "Albea", "Tipo", "Punto", "Freemont"],
  "Alfa Romeo": ["Giulia", "Stelvio", "159", "Giulietta", "Tonale"],
  "Seat": ["Leon", "Ibiza", "Altea", "Ateca", "Tarraco"],
  "Acura": ["MDX", "RDX", "TLX", "ILX", "ZDX"],
  "Daewoo": ["Nexia", "Matiz", "Gentra", "Lanos"],
  "Ravon": ["R2", "R3 Nexia", "R4", "Gentra"],
  "Smart": ["ForTwo", "ForFour"],
  "Tesla": ["Model 3", "Model Y", "Model S", "Model X"]
};

export const CAR_COLORS = [
  "Белый",
  "Чёрный",
  "Серебристый",
  "Серый",
  "Синий",
  "Тёмно-синий",
  "Красный",
  "Бордовый",
  "Зелёный",
  "Коричневый",
  "Бежевый",
  "Золотистый",
  "Голубой",
  "Оранжевый",
  "Жёлтый",
  "Фиолетовый"
];

export const TRANSMISSION_CATALOG = [
  // VAG (VW / Audi / Skoda / Porsche / Seat)
  { code: "DQ200", desc: "0AM / 0CW · VAG", makes: ["Volkswagen", "Audi", "Skoda", "Seat"] },
  { code: "DQ250", desc: "02E / 0D9 · VAG", makes: ["Volkswagen", "Audi", "Skoda", "Seat"] },
  { code: "DQ381", desc: "0GC · VAG", makes: ["Volkswagen", "Audi", "Skoda", "Seat"] },
  { code: "DQ500", desc: "0BH / 0DL · VAG", makes: ["Volkswagen", "Audi", "Skoda"] },
  { code: "DL501", desc: "0B5 · Audi / Porsche", makes: ["Audi", "Porsche"] },
  { code: "DL382", desc: "0CK / 0CL · Audi", makes: ["Audi"] },
  { code: "09G", desc: "TF-60SN · VAG / Mini", makes: ["Volkswagen", "Skoda", "Audi", "Seat", "Mini"] },
  { code: "09M", desc: "TF-61SN · VW / Skoda", makes: ["Volkswagen", "Skoda"] },
  { code: "09D", desc: "TR-60SN · Touareg / Q7 / Cayenne", makes: ["Volkswagen", "Audi", "Porsche"] },
  { code: "0C8", desc: "TR-80SD · Touareg / Q7 / Cayenne", makes: ["Volkswagen", "Audi", "Porsche"] },
  { code: "09P", desc: "AQ300 / AQ450 · VW / Skoda", makes: ["Volkswagen", "Skoda", "Audi"] },
  { code: "0AW", desc: "VL381 · Audi", makes: ["Audi"] },
  { code: "01J", desc: "VL300 · Audi", makes: ["Audi"] },
  { code: "7DT45", desc: "PDK · Porsche", makes: ["Porsche"] },
  { code: "7DT70", desc: "PDK · Porsche", makes: ["Porsche"] },

  // ZF (BMW / Audi / Land Rover / Jaguar / Jeep / Porsche / Dodge / Tank / Haval)
  { code: "8HP45", desc: "ZF · BMW / Jaguar / Land Rover / Jeep", makes: ["BMW", "Land Rover", "Jaguar", "Jeep", "Dodge", "Chrysler", "Alfa Romeo", "Tank", "Haval"] },
  { code: "8HP50", desc: "ZF · BMW / Tank / Haval / Alfa Romeo", makes: ["BMW", "Land Rover", "Jaguar", "Jeep", "Alfa Romeo", "Tank", "Haval"] },
  { code: "8HP55", desc: "ZF · Audi / VW / Porsche", makes: ["Audi", "Volkswagen", "Porsche"] },
  { code: "8HP65", desc: "ZF · Audi / VW / Porsche", makes: ["Audi", "Volkswagen", "Porsche"] },
  { code: "8HP70", desc: "ZF · BMW / Land Rover / Jeep / RAM", makes: ["BMW", "Land Rover", "Jaguar", "Jeep", "Dodge", "Porsche", "Alfa Romeo"] },
  { code: "8HP75", desc: "ZF · BMW / Land Rover / Jeep / RAM", makes: ["BMW", "Land Rover", "Jaguar", "Jeep", "Dodge", "Porsche"] },
  { code: "6HP19", desc: "ZF · BMW / Audi / Jaguar", makes: ["BMW", "Audi", "Jaguar", "Hyundai", "Genesis"] },
  { code: "6HP21", desc: "ZF · BMW / Jaguar", makes: ["BMW", "Jaguar"] },
  { code: "6HP26", desc: "ZF · BMW / Land Rover / Audi / Jaguar", makes: ["BMW", "Land Rover", "Jaguar", "Audi", "Ford"] },
  { code: "6HP28", desc: "ZF · BMW / Land Rover / Jaguar", makes: ["BMW", "Land Rover", "Jaguar", "Audi"] },
  { code: "9HP48", desc: "ZF · Land Rover / Jeep / Honda / Fiat", makes: ["Land Rover", "Jeep", "Honda", "Acura", "Fiat", "Chrysler"] },
  { code: "GA8F22AW", desc: "Aisin · BMW X1 / X2 / Mini", makes: ["BMW", "Mini"] },
  { code: "GA6F21WA", desc: "Aisin · BMW / Mini", makes: ["BMW", "Mini"] },
  { code: "7DCT300", desc: "Getrag · BMW / Mini / Renault / Geely", makes: ["BMW", "Mini", "Renault", "Geely", "Belgee", "Chery", "Exeed", "Omoda", "Jaecoo", "Jetour"] },

  // Mercedes-Benz
  { code: "722.6", desc: "5G-Tronic · Mercedes-Benz / Jeep / SsangYong", makes: ["Mercedes-Benz", "Jeep", "Chrysler", "SsangYong"] },
  { code: "722.8", desc: "Autotronic · Mercedes A / B-Class", makes: ["Mercedes-Benz"] },
  { code: "722.9", desc: "7G-Tronic · Mercedes-Benz", makes: ["Mercedes-Benz"] },
  { code: "725.0", desc: "9G-Tronic · Mercedes-Benz", makes: ["Mercedes-Benz"] },
  { code: "724.0", desc: "7G-DCT · Mercedes A / B / CLA / GLA", makes: ["Mercedes-Benz"] },
  { code: "724.1", desc: "8G-DCT · Mercedes A / B / CLA / GLA / GLB", makes: ["Mercedes-Benz"] },

  // Toyota / Lexus
  { code: "U660E", desc: "Aisin · Toyota / Lexus FWD", makes: ["Toyota", "Lexus"] },
  { code: "U660F", desc: "Aisin · Toyota / Lexus AWD", makes: ["Toyota", "Lexus"] },
  { code: "U760E", desc: "Aisin · Toyota Camry / RAV4 / Lexus", makes: ["Toyota", "Lexus"] },
  { code: "U760F", desc: "Aisin · Toyota RAV4 / Lexus AWD", makes: ["Toyota", "Lexus"] },
  { code: "UA80E", desc: "Aisin · Camry V70 / Highlander / Lexus", makes: ["Toyota", "Lexus"] },
  { code: "UA80F", desc: "Aisin · RAV4 / Highlander / Lexus AWD", makes: ["Toyota", "Lexus"] },
  { code: "U151E", desc: "Aisin · Toyota / Lexus", makes: ["Toyota", "Lexus"] },
  { code: "U151F", desc: "Aisin · Toyota / Lexus AWD", makes: ["Toyota", "Lexus"] },
  { code: "U250E", desc: "Aisin · Toyota Camry / Corolla", makes: ["Toyota", "Lexus"] },
  { code: "U241E", desc: "Aisin · Toyota Camry / RAV4", makes: ["Toyota"] },
  { code: "AB60E", desc: "Aisin · Land Cruiser 200 / Tundra", makes: ["Toyota", "Lexus"] },
  { code: "AB60F", desc: "Aisin · Land Cruiser 200 / LX570", makes: ["Toyota", "Lexus"] },
  { code: "A750E", desc: "Aisin · Land Cruiser / Prado / GX", makes: ["Toyota", "Lexus"] },
  { code: "A750F", desc: "Aisin · Land Cruiser / Prado / GX AWD", makes: ["Toyota", "Lexus"] },
  { code: "AC60E", desc: "Aisin · Prado 150 / Hilux / Fortuner", makes: ["Toyota", "Lexus"] },
  { code: "AC60F", desc: "Aisin · Prado 150 / Hilux / Fortuner AWD", makes: ["Toyota", "Lexus"] },
  { code: "A760E", desc: "Aisin · Lexus IS / GS / Crown", makes: ["Toyota", "Lexus"] },
  { code: "A761E", desc: "Aisin · Lexus GS / LS / SC", makes: ["Lexus"] },
  { code: "A960E", desc: "Aisin · Lexus IS250 / GS250 / Mark X", makes: ["Toyota", "Lexus"] },
  { code: "AE80F", desc: "Aisin · Land Cruiser 300 / LX600", makes: ["Toyota", "Lexus"] },
  { code: "K111", desc: "Aisin · Toyota RAV4 / Avensis", makes: ["Toyota"] },
  { code: "K112", desc: "Aisin · Toyota RAV4 / C-HR", makes: ["Toyota"] },
  { code: "K114", desc: "Aisin · Toyota RAV4 / C-HR", makes: ["Toyota", "Lexus"] },
  { code: "K120", desc: "Aisin · Toyota RAV4 / Corolla / C-HR", makes: ["Toyota", "Lexus"] },
  { code: "K311", desc: "Aisin · Toyota Corolla / Auris", makes: ["Toyota"] },
  { code: "K313", desc: "Aisin · Toyota Corolla / Auris", makes: ["Toyota"] },

  // Kia / Hyundai / Genesis
  { code: "A6GF1", desc: "Hyundai-Kia · Rio / Solaris / Ceed / Creta", makes: ["Kia", "Hyundai"] },
  { code: "A6MF1", desc: "Hyundai-Kia · Sportage / Tucson / Optima / Sonata", makes: ["Kia", "Hyundai"] },
  { code: "A6MF2", desc: "Hyundai-Kia · Sportage / Tucson / Sorento", makes: ["Kia", "Hyundai"] },
  { code: "A6LF1", desc: "Hyundai-Kia · Sorento / Santa Fe", makes: ["Kia", "Hyundai"] },
  { code: "A6LF2", desc: "Hyundai-Kia · Sorento / Santa Fe / Optima", makes: ["Kia", "Hyundai"] },
  { code: "A6LF3", desc: "Hyundai-Kia · Sorento / Santa Fe / Carnival", makes: ["Kia", "Hyundai"] },
  { code: "A8LF1", desc: "Hyundai-Kia · K5 / Sonata / Sorento / Santa Fe", makes: ["Kia", "Hyundai", "Genesis"] },
  { code: "A8LF2", desc: "Hyundai-Kia · Palisade / Carnival / Santa Fe", makes: ["Kia", "Hyundai", "Genesis"] },
  { code: "A8TR1", desc: "Hyundai-Kia · Genesis / Stinger / Mohave", makes: ["Genesis", "Kia", "Hyundai"] },
  { code: "D7UF1", desc: "Hyundai-Kia · Ceed / Sportage / Tucson / Seltos", makes: ["Kia", "Hyundai"] },
  { code: "D7GF1", desc: "Hyundai-Kia · Ceed / i30 / Elantra", makes: ["Kia", "Hyundai"] },
  { code: "D8F48W", desc: "Hyundai-Kia · Sorento / Santa Fe", makes: ["Kia", "Hyundai"] },
  { code: "A4CF1", desc: "Hyundai-Kia · Solaris / Rio / Accent", makes: ["Kia", "Hyundai"] },
  { code: "A4CF2", desc: "Hyundai-Kia · Elantra / Cerato / Ceed", makes: ["Kia", "Hyundai"] },
  { code: "F4A42", desc: "Hyundai-Kia / Mitsubishi", makes: ["Kia", "Hyundai", "Mitsubishi"] },

  // Nissan / Infiniti / Mitsubishi / Renault (Jatco & Aisin)
  { code: "JF011E", desc: "Jatco RE0F10A · Qashqai / X-Trail / Outlander / ASX", makes: ["Nissan", "Mitsubishi", "Renault", "Peugeot", "Citroen", "Jeep", "Dodge", "Suzuki"] },
  { code: "JF015E", desc: "Jatco RE0F11A · Juke / Kaptur / Arkana / Vesta", makes: ["Nissan", "Renault", "Lada", "Mitsubishi", "Suzuki"] },
  { code: "JF016E", desc: "Jatco RE0F10D · X-Trail T32 / Qashqai J11 / Outlander", makes: ["Nissan", "Infiniti", "Mitsubishi", "Renault"] },
  { code: "JF017E", desc: "Jatco RE0F10E · Murano / Teana / Pathfinder / QX60", makes: ["Nissan", "Infiniti", "Renault"] },
  { code: "JF613E", desc: "Jatco · Outlander 3.0 / Qashqai / Koleos", makes: ["Mitsubishi", "Nissan", "Renault", "Peugeot", "Citroen"] },
  { code: "RE7R01A", desc: "Jatco JR710E · Infiniti FX / QX70 / QX80 / Patrol", makes: ["Infiniti", "Nissan"] },
  { code: "RE5R05A", desc: "Jatco JR507E · Pathfinder / FX35 / Navara / Starex", makes: ["Nissan", "Infiniti", "Hyundai", "Kia"] },
  { code: "RE4F03B", desc: "Jatco · Nissan Almera / Tiida / Note", makes: ["Nissan"] },
  { code: "RE4F04B", desc: "Jatco · Nissan X-Trail T30 / Maxima", makes: ["Nissan"] },
  { code: "V5A51", desc: "Aisin · Mitsubishi Pajero / Pajero Sport / L200", makes: ["Mitsubishi"] },
  { code: "R5A51", desc: "Aisin · Mitsubishi Pajero / L200", makes: ["Mitsubishi"] },
  { code: "V8AWG", desc: "Aisin · Mitsubishi Pajero Sport", makes: ["Mitsubishi"] },
  { code: "DCT470", desc: "Getrag SST · Mitsubishi", makes: ["Mitsubishi"] },

  // Ford / Volvo / Land Rover / Jaguar / PSA
  { code: "6DCT450", desc: "Getrag MPS6 · Ford / Volvo / Land Rover", makes: ["Ford", "Volvo", "Land Rover", "Dodge", "Chrysler"] },
  { code: "6DCT250", desc: "Getrag DPS6 · Ford Focus / Fiesta / EcoSport", makes: ["Ford", "Renault"] },
  { code: "6F35", desc: "Ford · Kuga / Mondeo / Escape / Focus", makes: ["Ford"] },
  { code: "6F50", desc: "Ford · Explorer / Edge", makes: ["Ford"] },
  { code: "6F55", desc: "Ford · Explorer / Taurus", makes: ["Ford"] },
  { code: "8F35", desc: "Ford · Focus / Kuga / Escape", makes: ["Ford"] },
  { code: "8F40", desc: "Ford · Mondeo / Edge / S-MAX", makes: ["Ford"] },
  { code: "10R80", desc: "Ford · Explorer / F-150 / Mustang", makes: ["Ford"] },
  { code: "TF-80SC", desc: "Aisin AF40 · Volvo / Land Rover / Ford / Opel / PSA", makes: ["Volvo", "Land Rover", "Ford", "Peugeot", "Citroen", "Opel", "Cadillac", "Alfa Romeo"] },
  { code: "TF-81SC", desc: "Aisin · Ford / Mazda / Volvo / Land Rover", makes: ["Volvo", "Land Rover", "Ford", "Mazda"] },
  { code: "TG-81SC", desc: "Aisin EAT8 · Volvo / Peugeot / Geely / Changan / BMW", makes: ["Volvo", "Peugeot", "Citroen", "Geely", "Changan", "GAC", "Exeed", "Chery", "BMW", "Mini", "Lexus"] },
  { code: "TF-71SC", desc: "Aisin EAT6 · Peugeot / Citroen / Changan / Geely / Suzuki", makes: ["Peugeot", "Citroen", "Changan", "Geely", "GAC", "Suzuki", "Mini"] },
  { code: "AW55-50SN", desc: "Aisin · Volvo / Opel / Nissan / Renault / Chevrolet", makes: ["Volvo", "Opel", "Chevrolet", "Renault", "Nissan"] },

  // GM (Chevrolet / Opel / Cadillac)
  { code: "6T30", desc: "GM · Chevrolet Aveo / Cruze / Cobalt / Ravon", makes: ["Chevrolet", "Opel", "Ravon", "Daewoo"] },
  { code: "6T40", desc: "GM · Cruze / Astra J / Mokka / Orlando / Captiva", makes: ["Chevrolet", "Opel", "Cadillac"] },
  { code: "6T45", desc: "GM · Captiva / Antara / Astra J / Orlando", makes: ["Chevrolet", "Opel", "Cadillac"] },
  { code: "6T50", desc: "GM · Captiva / Antara / Malibu / Equinox", makes: ["Chevrolet", "Opel", "Cadillac"] },
  { code: "6L45", desc: "GM · BMW X3 E83 / Cadillac CTS / SRX", makes: ["Chevrolet", "Cadillac", "BMW"] },
  { code: "6L50", desc: "GM · Cadillac CTS / ATS / SRX", makes: ["Cadillac", "Chevrolet"] },
  { code: "6L80", desc: "GM · Chevrolet Tahoe / Cadillac Escalade", makes: ["Chevrolet", "Cadillac"] },
  { code: "6L90", desc: "GM · Chevrolet Suburban / Silverado / Escalade", makes: ["Chevrolet", "Cadillac"] },
  { code: "8L45", desc: "GM · Cadillac CT4 / CT5 / ATS / Camaro", makes: ["Cadillac", "Chevrolet"] },
  { code: "8L90", desc: "GM · Chevrolet Tahoe / Cadillac Escalade", makes: ["Cadillac", "Chevrolet"] },

  // Mazda
  { code: "FW6A-EL", desc: "Mazda Skyactiv · Mazda 3 / 6 / CX-5", makes: ["Mazda"] },
  { code: "GW6A-EL", desc: "Mazda Skyactiv · CX-5 2.5T / CX-9", makes: ["Mazda"] },
  { code: "FN4A-EL", desc: "4F27E · Mazda 3 / 6 / Ford Focus 2", makes: ["Mazda", "Ford"] },
  { code: "FS5A-EL", desc: "FNR5 · Mazda 3 / 6 / CX-7 / Ford", makes: ["Mazda", "Ford"] },

  // Honda / Acura
  { code: "MCTA", desc: "Honda · Accord CL7 / CL9", makes: ["Honda", "Acura"] },
  { code: "MCLA", desc: "Honda · Accord / CR-V", makes: ["Honda"] },
  { code: "BCLA", desc: "Honda · Accord / Element", makes: ["Honda"] },
  { code: "B90A", desc: "Honda · CR-V / Accord", makes: ["Honda"] },
  { code: "M91A", desc: "Honda · CR-V", makes: ["Honda"] },
  { code: "G-Design", desc: "Honda · CR-V / Civic / Fit / Vezel", makes: ["Honda"] },

  // Subaru
  { code: "TR580", desc: "Subaru Lineartronic · Forester / XV / Outback 2.5", makes: ["Subaru"] },
  { code: "TR690", desc: "Subaru Lineartronic · Outback 3.6 / Forester XT / WRX", makes: ["Subaru"] },
  { code: "5EAT", desc: "Subaru · Outback / Tribeca / Legacy", makes: ["Subaru"] },
  { code: "4EAT", desc: "Subaru · Forester / Impreza / Legacy", makes: ["Subaru"] },

  // Renault / PSA
  { code: "AL4", desc: "PSA · Peugeot / Citroen", makes: ["Peugeot", "Citroen", "Renault"] },
  { code: "DP0", desc: "Renault · Logan / Megane / Scenic / Kangoo", makes: ["Renault", "Peugeot", "Citroen"] },
  { code: "DP2", desc: "Renault · Logan / Sandero / Duster / Fluence", makes: ["Renault"] },
  { code: "DP8", desc: "Renault · Duster 4x4 / Kaptur 4x4", makes: ["Renault"] },
  { code: "DC4", desc: "Getrag EDC · Renault", makes: ["Renault"] },
  { code: "DW5", desc: "Getrag EDC · Renault", makes: ["Renault"] },

  // Chinese brands (Chery / Exeed / Omoda / Geely / Haval / Tank / Changan / Jetour / Jaecoo / GAC)
  { code: "018CHA", desc: "WLY CVT18 · Chery Tiggo 4 / 7 / Kaiyi / Lada", makes: ["Chery", "Omoda", "Exeed", "Kaiyi", "BAIC", "Lada"] },
  { code: "025CHA", desc: "WLY CVT25 · Chery Tiggo 7 Pro / Omoda C5 / Exeed LX", makes: ["Chery", "Omoda", "Exeed", "Kaiyi", "BAIC", "Moskvich"] },
  { code: "730DHB", desc: "Getrag 7DCT · Chery Tiggo 7/8 Pro Max / Exeed / Jetour", makes: ["Chery", "Exeed", "Omoda", "Jaecoo", "Jetour"] },
  { code: "738DHA", desc: "Getrag 7DCT · Chery Tiggo 8 Pro Max / Exeed TXL / VX / Jaecoo", makes: ["Chery", "Exeed", "Jaecoo", "Jetour"] },
  { code: "7DCT450", desc: "GW7DCT1 / GW7DCT2 · Haval Jolion / F7 / F7x / Dargo", makes: ["Haval"] },
  { code: "9AT", desc: "HYCET 9AT / 9HAT · Tank 500 / Haval H9", makes: ["Tank", "Haval"] },
  { code: "DF727", desc: "Tsingshan 7DCT · Changan CS35 / CS55 / UNI-T / UNI-V", makes: ["Changan"] },
  { code: "DF733", desc: "Tsingshan 7DCT · Changan CS55 Plus / UNI-T", makes: ["Changan"] },
  { code: "7DCT330", desc: "Geely · Coolray / Atlas Pro / Belgee X50", makes: ["Geely", "Belgee"] },
  { code: "DSI M11", desc: "DSI 6AT · Geely Atlas / SsangYong Actyon", makes: ["Geely", "SsangYong"] },
  { code: "VT3", desc: "Punch · Moskvich 3 / JAC / Dongfeng / FAW", makes: ["Moskvich", "Dongfeng", "FAW", "BAIC"] }
];

// Точечное сопоставление "Марка|Модель" -> приоритетные коды КПП (точное совпадение code)
const MODEL_TRANSMISSIONS = {
  "volkswagen|polo": ["09G", "DQ200"],
  "volkswagen|golf": ["DQ200", "DQ250", "DQ381", "09G"],
  "volkswagen|jetta": ["09G", "DQ200", "DQ250"],
  "volkswagen|passat": ["DQ200", "DQ250", "DQ381", "09G", "09M"],
  "volkswagen|passat cc": ["DQ200", "DQ250", "09G"],
  "volkswagen|tiguan": ["DQ500", "DQ250", "DQ381", "09M", "09G", "09P"],
  "volkswagen|touareg": ["0C8", "09D", "8HP55", "8HP65"],
  "volkswagen|teramont": ["09P", "DQ500"],
  "volkswagen|taos": ["09P", "DQ381"],
  "volkswagen|multivan": ["DQ500", "DQ250", "09G"],
  "volkswagen|transporter": ["DQ500", "DQ250"],
  "volkswagen|caravelle": ["DQ500", "DQ250"],
  "skoda|octavia": ["DQ200", "DQ250", "DQ381", "09G", "09P"],
  "skoda|rapid": ["09G", "DQ200"],
  "skoda|superb": ["DQ200", "DQ250", "DQ381", "09G"],
  "skoda|kodiaq": ["DQ500", "DQ250", "DQ381"],
  "skoda|karoq": ["09P", "DQ381", "DQ200"],
  "skoda|yeti": ["DQ200", "DQ250", "09G"],
  "audi|a3": ["DQ200", "DQ250", "DQ381", "09G"],
  "audi|a4": ["DL382", "DL501", "0AW", "01J", "8HP55"],
  "audi|a5": ["DL382", "DL501", "0AW", "8HP55"],
  "audi|a6": ["DL382", "DL501", "0AW", "8HP55", "6HP19"],
  "audi|a7": ["DL501", "DL382", "8HP55"],
  "audi|a8": ["8HP55", "8HP65", "6HP26"],
  "audi|q3": ["DQ500", "DQ250", "DQ381"],
  "audi|q5": ["DL501", "DL382", "8HP55"],
  "audi|q7": ["8HP55", "8HP65", "0C8", "09D"],
  "audi|q8": ["8HP65", "8HP55"],
  "porsche|cayenne": ["0C8", "09D", "8HP55", "8HP70"],
  "porsche|macan": ["DL501", "7DT45"],
  "porsche|panamera": ["7DT70", "7DT45"],
  "toyota|camry": ["U760E", "U660E", "UA80E", "U250E"],
  "toyota|rav4": ["K111", "K112", "K114", "K120", "U760F", "UA80F", "U151F", "U241E"],
  "toyota|corolla": ["K311", "K313", "K120", "U250E"],
  "toyota|land cruiser 200": ["AB60F", "AB60E", "A750F"],
  "toyota|land cruiser 300": ["AE80F"],
  "toyota|land cruiser prado": ["AC60F", "A750F"],
  "toyota|highlander": ["U660F", "UA80F", "U151F"],
  "toyota|fortuner": ["AC60F", "A750F"],
  "toyota|hilux": ["AC60F", "A750F"],
  "lexus|rx": ["U660F", "U660E", "UA80F", "U151F"],
  "lexus|nx": ["U760F", "UA80F", "K114"],
  "lexus|es": ["U660E", "U760E", "UA80E"],
  "lexus|lx": ["AB60F", "AE80F"],
  "lexus|gx": ["A750F", "AC60F"],
  "bmw|3 series": ["8HP45", "8HP50", "6HP19", "6HP21", "8HP70"],
  "bmw|5 series": ["8HP45", "8HP50", "8HP70", "6HP19", "6HP26"],
  "bmw|7 series": ["8HP70", "8HP75", "8HP45", "6HP26"],
  "bmw|x1": ["GA8F22AW", "7DCT300", "8HP45", "6HP19"],
  "bmw|x3": ["8HP45", "8HP50", "8HP70", "6L45", "6HP19"],
  "bmw|x5": ["8HP70", "8HP75", "8HP45", "8HP50", "6HP26", "6HP28"],
  "bmw|x6": ["8HP70", "8HP75", "8HP45", "6HP26"],
  "bmw|x7": ["8HP75", "8HP70", "8HP50"],
  "mercedes-benz|a-class": ["724.0", "724.1", "722.8"],
  "mercedes-benz|b-class": ["724.0", "724.1", "722.8"],
  "mercedes-benz|cla": ["724.0", "724.1"],
  "mercedes-benz|gla": ["724.0", "724.1"],
  "mercedes-benz|glb": ["724.1"],
  "mercedes-benz|c-class": ["722.9", "725.0", "722.6"],
  "mercedes-benz|e-class": ["725.0", "722.9", "722.6"],
  "mercedes-benz|s-class": ["725.0", "722.9", "722.6"],
  "mercedes-benz|glc": ["725.0", "722.9"],
  "mercedes-benz|gle": ["725.0", "722.9"],
  "mercedes-benz|gls": ["725.0", "722.9"],
  "mercedes-benz|g-class": ["725.0", "722.9", "722.6"],
  "kia|rio": ["A6GF1", "A4CF1"],
  "kia|ceed": ["A6GF1", "D7UF1", "D7GF1", "A4CF2"],
  "kia|cerato": ["A6GF1", "A6MF1", "A4CF2"],
  "kia|k5": ["A6MF1", "A8LF1"],
  "kia|optima": ["A6MF1", "A6LF1", "D7UF1"],
  "kia|sportage": ["A6MF1", "A6MF2", "A6LF1", "A8LF1", "D7UF1"],
  "kia|sorento": ["A6LF1", "A6LF2", "A6MF1", "A8LF1", "D8F48W"],
  "kia|seltos": ["A6GF1", "D7UF1"],
  "kia|carnival": ["A8LF1", "A8LF2", "A6LF3"],
  "kia|mohave": ["A8TR1", "6HP26"],
  "hyundai|solaris": ["A6GF1", "A4CF1"],
  "hyundai|creta": ["A6GF1", "A6MF1"],
  "hyundai|elantra": ["A6GF1", "A6MF1", "A4CF2"],
  "hyundai|sonata": ["A6MF1", "A8LF1"],
  "hyundai|tucson": ["A6MF1", "A6MF2", "A6LF1", "A8LF1", "D7UF1"],
  "hyundai|santa fe": ["A6LF1", "A6LF2", "A6MF1", "A8LF1", "D8F48W"],
  "hyundai|palisade": ["A8LF1", "A8LF2"],
  "nissan|qashqai": ["JF016E", "JF011E", "JF015E"],
  "nissan|x-trail": ["JF016E", "JF011E", "JF613E"],
  "nissan|juke": ["JF015E", "JF011E", "JF016E"],
  "nissan|murano": ["JF017E", "JF011E"],
  "nissan|teana": ["JF016E", "JF017E", "JF011E"],
  "nissan|patrol": ["RE7R01A"],
  "infiniti|qx50": ["JF016E", "RE7R01A"],
  "infiniti|qx60": ["JF017E", "JF016E"],
  "infiniti|qx70": ["RE7R01A"],
  "infiniti|qx80": ["RE7R01A"],
  "infiniti|fx37": ["RE7R01A"],
  "mitsubishi|outlander": ["JF016E", "JF011E", "JF613E"],
  "mitsubishi|asx": ["JF011E", "JF016E"],
  "mitsubishi|pajero": ["V5A51", "R5A51"],
  "mitsubishi|pajero sport": ["V8AWG", "V5A51"],
  "mazda|cx-5": ["FW6A-EL", "GW6A-EL"],
  "mazda|6": ["FW6A-EL", "FS5A-EL"],
  "mazda|3": ["FW6A-EL", "FN4A-EL"],
  "mazda|cx-9": ["GW6A-EL", "TF-81SC"],
  "ford|focus": ["6DCT250", "6F35", "6DCT450", "FN4A-EL"],
  "ford|kuga": ["6F35", "6DCT450", "8F35"],
  "ford|mondeo": ["6F35", "6DCT450", "TF-80SC"],
  "ford|explorer": ["6F50", "6F55", "10R80"],
  "volvo|xc60": ["TG-81SC", "TF-80SC", "6DCT450"],
  "volvo|xc90": ["TG-81SC", "TF-80SC"],
  "volvo|xc40": ["TG-81SC"],
  "land rover|range rover": ["8HP70", "8HP75", "8HP45", "6HP26", "6HP28"],
  "land rover|range rover sport": ["8HP70", "8HP75", "8HP45", "6HP26"],
  "land rover|range rover evoque": ["9HP48", "TF-80SC"],
  "land rover|discovery sport": ["9HP48"],
  "land rover|freelander": ["TF-80SC"],
  "chevrolet|cruze": ["6T30", "6T40"],
  "chevrolet|aveo": ["6T30"],
  "chevrolet|captiva": ["6T45", "6T50"],
  "chevrolet|tahoe": ["6L80", "8L90"],
  "opel|astra": ["6T40", "6T45", "TF-80SC"],
  "opel|insignia": ["TF-80SC", "6T45"],
  "opel|mokka": ["6T40", "6T45"],
  "subaru|forester": ["TR580", "TR690", "4EAT"],
  "subaru|outback": ["TR580", "TR690", "5EAT"],
  "subaru|xv": ["TR580"],
  "renault|duster": ["DP8", "DP2", "JF016E"],
  "renault|kaptur": ["JF015E", "JF016E", "DP8", "DP2"],
  "renault|arkana": ["JF016E", "JF015E"],
  "renault|logan": ["DP2", "DP0", "JF015E"],
  "peugeot|3008": ["TG-81SC", "TF-71SC", "TF-80SC"],
  "peugeot|408": ["TF-71SC", "AL4"],
  "chery|tiggo 4": ["018CHA"],
  "chery|tiggo 4 pro": ["018CHA", "025CHA"],
  "chery|tiggo 7 pro": ["025CHA", "730DHB"],
  "chery|tiggo 7 pro max": ["025CHA", "730DHB"],
  "chery|tiggo 8 pro": ["730DHB", "025CHA"],
  "chery|tiggo 8 pro max": ["738DHA", "730DHB"],
  "exeed|lx": ["025CHA", "730DHB"],
  "exeed|txl": ["738DHA", "730DHB", "TG-81SC"],
  "exeed|vx": ["738DHA", "TG-81SC"],
  "exeed|rx": ["738DHA", "TG-81SC"],
  "omoda|c5": ["025CHA", "730DHB"],
  "jaecoo|j7": ["730DHB", "738DHA"],
  "jaecoo|j8": ["738DHA"],
  "jetour|dashing": ["730DHB"],
  "jetour|t2": ["738DHA", "TG-81SC"],
  "geely|coolray": ["7DCT330", "7DCT300"],
  "geely|monjaro": ["TG-81SC"],
  "geely|tugella": ["TG-81SC"],
  "geely|atlas": ["DSI M11", "TF-71SC", "7DCT330", "TG-81SC"],
  "geely|atlas pro": ["7DCT330", "TF-71SC"],
  "belgee|x50": ["7DCT330"],
  "belgee|x70": ["7DCT330", "TF-71SC"],
  "haval|jolion": ["7DCT450"],
  "haval|f7": ["7DCT450"],
  "haval|f7x": ["7DCT450"],
  "haval|dargo": ["7DCT450"],
  "haval|h9": ["8HP45", "8HP50", "9AT"],
  "tank|300": ["8HP50", "8HP45"],
  "tank|500": ["9AT"],
  "changan|cs35 plus": ["DF727", "TF-71SC"],
  "changan|cs55 plus": ["DF727", "DF733"],
  "changan|cs75 plus": ["TG-81SC", "TF-71SC"],
  "changan|uni-k": ["TG-81SC"],
  "changan|uni-t": ["DF727", "DF733"],
  "changan|uni-v": ["DF727"],
  "gac|gs8": ["TG-81SC", "TF-71SC"],
  "lada|vesta": ["JF015E", "018CHA"]
};

// WMI (первые 3 символа VIN) -> Марка
export const WMI_MAP = {
  // Россия и СНГ
  "XTA": "Lada",
  "XTT": "УАЗ",
  "X96": "ГАЗ",
  "X9L": "Ford",
  "X9F": "Ford",
  "XW7": "Toyota",
  "XW8": "Volkswagen",
  "XWE": "Kia",
  "XWF": "Chevrolet",
  "XUF": "Opel",
  "X4X": "BMW",
  "X7L": "Renault",
  "X7M": "Hyundai",
  "Z94": "Hyundai",
  "Z8N": "Nissan",
  "Z8T": "Peugeot",
  "Z8M": "Mercedes-Benz",
  "Z8U": "Mitsubishi",
  "Z0X": "Haval",
  "XZG": "Haval",
  "Y4K": "Geely",
  "Y3K": "Belgee",
  // Германия
  "WVW": "Volkswagen",
  "WV1": "Volkswagen",
  "WV2": "Volkswagen",
  "WVG": "Volkswagen",
  "WAU": "Audi",
  "WA1": "Audi",
  "WUA": "Audi",
  "WBA": "BMW",
  "WBS": "BMW",
  "WBY": "BMW",
  "WBX": "BMW",
  "WMW": "Mini",
  "WDD": "Mercedes-Benz",
  "WDB": "Mercedes-Benz",
  "WDC": "Mercedes-Benz",
  "WDF": "Mercedes-Benz",
  "W1K": "Mercedes-Benz",
  "W1N": "Mercedes-Benz",
  "W1V": "Mercedes-Benz",
  "WME": "Smart",
  "WP0": "Porsche",
  "WP1": "Porsche",
  "W0L": "Opel",
  "W0V": "Opel",
  "WF0": "Ford",
  // Европа
  "TMB": "Skoda",
  "VSS": "Seat",
  "VF1": "Renault",
  "VF3": "Peugeot",
  "VF7": "Citroen",
  "VR3": "Peugeot",
  "VR7": "Citroen",
  "YV1": "Volvo",
  "YV4": "Volvo",
  "SAL": "Land Rover",
  "SAJ": "Jaguar",
  "SCC": "Lotus",
  "ZAR": "Alfa Romeo",
  "ZFA": "Fiat",
  "ZLA": "Lancia",
  "SJN": "Nissan",
  "SHH": "Honda",
  "SHS": "Honda",
  "SB1": "Toyota",
  "NMT": "Toyota",
  "NM0": "Ford",
  "NLH": "Hyundai",
  "U5Y": "Kia",
  "U6Y": "Kia",
  "TMA": "Hyundai",
  "TRU": "Audi",
  "TSM": "Suzuki",
  // Япония
  "JTD": "Toyota",
  "JTE": "Toyota",
  "JTM": "Toyota",
  "JTN": "Toyota",
  "JTK": "Toyota",
  "JTL": "Toyota",
  "JT1": "Toyota",
  "JT2": "Toyota",
  "JT3": "Toyota",
  "JTH": "Lexus",
  "JTJ": "Lexus",
  "JT8": "Lexus",
  "JT6": "Lexus",
  "JMB": "Mitsubishi",
  "JA3": "Mitsubishi",
  "JA4": "Mitsubishi",
  "JMZ": "Mazda",
  "JM1": "Mazda",
  "JM3": "Mazda",
  "JHM": "Honda",
  "JH4": "Acura",
  "JN1": "Nissan",
  "JN8": "Nissan",
  "JNK": "Infiniti",
  "JNR": "Infiniti",
  "JF1": "Subaru",
  "JF2": "Subaru",
  "JS2": "Suzuki",
  "JS3": "Suzuki",
  "JSA": "Suzuki",
  // Корея
  "KMH": "Hyundai",
  "KM8": "Hyundai",
  "KMF": "Hyundai",
  "KMT": "Genesis",
  "KNA": "Kia",
  "KND": "Kia",
  "KNE": "Kia",
  "KNH": "Kia",
  "KL1": "Chevrolet",
  "KLA": "Daewoo",
  "KPT": "SsangYong",
  "KP4": "SsangYong",
  "KNM": "Renault",
  // Китай
  "LVV": "Chery",
  "LVT": "Chery",
  "LNN": "Chery",
  "L6T": "Geely",
  "LB3": "Geely",
  "LGW": "Haval",
  "LS4": "Changan",
  "LS5": "Changan",
  "LS6": "Changan",
  "LSV": "Volkswagen",
  "LFV": "Volkswagen",
  "LFM": "Toyota",
  "LVG": "Toyota",
  "LHG": "Honda",
  "LGB": "Nissan",
  "LNB": "BAIC",
  "LSG": "Chevrolet",
  "LGX": "BYD",
  "LC0": "BYD",
  "LMG": "GAC",
  "LWV": "GAC",
  "LFP": "FAW",
  "LF3": "FAW",
  "LZW": "Chevrolet",
  "LDP": "Dongfeng",
  "LDC": "Peugeot",
  "HLX": "Li Auto",
  "LW4": "Li Auto",
  "L6T": "Geely",
  "LJD": "Kia",
  "LBE": "Hyundai",
  "LBV": "BMW",
  "LE4": "Mercedes-Benz",
  // США / Канада / Мексика
  "1FA": "Ford",
  "1FB": "Ford",
  "1FM": "Ford",
  "1FT": "Ford",
  "2FM": "Ford",
  "3FA": "Ford",
  "1G1": "Chevrolet",
  "1GC": "Chevrolet",
  "1GN": "Chevrolet",
  "1G6": "Cadillac",
  "1GY": "Cadillac",
  "1C4": "Jeep",
  "1J4": "Jeep",
  "1J8": "Jeep",
  "1C3": "Chrysler",
  "2C3": "Chrysler",
  "1B3": "Dodge",
  "1D4": "Dodge",
  "1D7": "Dodge",
  "2C4": "Chrysler",
  "2T1": "Toyota",
  "4T1": "Toyota",
  "4T3": "Toyota",
  "5TD": "Toyota",
  "5TF": "Toyota",
  "2T2": "Lexus",
  "58A": "Lexus",
  "5UX": "BMW",
  "5YM": "BMW",
  "4JG": "Mercedes-Benz",
  "55S": "Mercedes-Benz",
  "5YJ": "Tesla",
  "7SA": "Tesla",
  "5NP": "Hyundai",
  "5XX": "Kia",
  "5XY": "Kia",
  "1HG": "Honda",
  "2HG": "Honda",
  "5J6": "Honda",
  "5FR": "Acura",
  "1N4": "Nissan",
  "5N1": "Nissan",
  "4S3": "Subaru",
  "4S4": "Subaru",
  "1VW": "Volkswagen",
  "3VW": "Volkswagen"
};

// 10-й символ VIN -> год выпуска (цикл 30 лет: 1980-2009 / 2010-2039)
const VIN_YEAR_CODES = "ABCDEFGHJKLMNPRSTVWXY123456789";

export function normalizeVin(raw) {
  return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function validateVin(raw) {
  const vin = normalizeVin(raw);
  if (vin.length !== 17) return { valid: false, vin, reason: "VIN должен содержать ровно 17 символов" };
  if (/[IOQ]/.test(vin)) return { valid: false, vin, reason: "VIN не может содержать буквы I, O или Q" };
  return { valid: true, vin, reason: "" };
}

export function decodeVinYear(vin) {
  const clean = normalizeVin(vin);
  if (clean.length < 10) return "";
  const ch = clean[9];
  const idx = VIN_YEAR_CODES.indexOf(ch);
  if (idx === -1) return "";
  const yearModern = 2010 + idx;
  const yearClassic = 1980 + idx;
  const maxYear = new Date().getFullYear() + 1;
  // Цифры 1-9 в 10-м знаке — это 2001-2009 (а 2031-2039 ещё далеко)
  if (yearModern <= maxYear) {
    // Для букв A-T (2010-2026) современная эпоха намного вероятнее на сервисе,
    // но если 7-й символ цифра (правило ISO 3779 для авто до 2010 в США), уточнять не обязательно:
    // большинство авто на сервисе 2010-2026, а 1-9 -> 2001-2009.
    return String(yearModern);
  }
  return String(yearClassic);
}

export function canonicalizeMake(rawMake) {
  const clean = String(rawMake || "").trim();
  if (!clean) return "";
  const lower = clean.toLowerCase();
  const aliases = {
    "mercedes": "Mercedes-Benz",
    "mercedes benz": "Mercedes-Benz",
    "mercedes-benz": "Mercedes-Benz",
    "vw": "Volkswagen",
    "volkswagen": "Volkswagen",
    "bmw": "BMW",
    "ваз": "Lada",
    "vaz": "Lada",
    "lada": "Lada",
    "газ": "ГАЗ",
    "gaz": "ГАЗ",
    "уаз": "УАЗ",
    "uaz": "УАЗ",
    "land rover": "Land Rover",
    "land-rover": "Land Rover",
    "range rover": "Land Rover",
    "ssang yong": "SsangYong",
    "ssangyong": "SsangYong",
    "alfa romeo": "Alfa Romeo",
    "li": "Li Auto",
    "lixiang": "Li Auto",
    "li auto": "Li Auto",
    "great wall": "Haval",
    "gwm": "Haval",
    "gac": "GAC",
    "byd": "BYD",
    "faw": "FAW",
    "baic": "BAIC"
  };
  if (aliases[lower]) return aliases[lower];
  const exact = Object.keys(CAR_CATALOG).find((m) => m.toLowerCase() === lower);
  if (exact) return exact;
  // Title case fallback
  return clean.replace(/w/g, (c) => c.toUpperCase());
}

function collectCarsFromData(clients, workOrders) {
  const cars = [];
  (clients || []).forEach((client) => {
    (client && client.cars || []).forEach((car) => {
      if (car) cars.push(car);
    });
  });
  (workOrders || []).forEach((order) => {
    if (order && order.car) cars.push(order.car);
  });
  return cars;
}

export function getMakeOptions(clients, workOrders) {
  const seen = new Map();
  const add = (make, fromDb) => {
    const clean = String(make || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, { value: clean, label: clean, meta: fromDb ? "Из базы" : "", fromDb: !!fromDb });
    } else if (fromDb) {
      seen.get(key).fromDb = true;
    }
  };
  // Сначала марки из базы пользователя (приоритетно знакомые), затем весь каталог
  collectCarsFromData(clients, workOrders).forEach((car) => add(car.make, true));
  Object.keys(CAR_CATALOG).forEach((make) => add(make, false));
  const list = Array.from(seen.values());
  list.sort((a, b) => {
    if (a.fromDb !== b.fromDb) return a.fromDb ? -1 : 1;
    return a.label.localeCompare(b.label, "ru");
  });
  return list.map(({ value, label, meta }) => ({ value, label, meta }));
}

export function getModelOptions(make, clients, workOrders) {
  const canonical = canonicalizeMake(make);
  const makeLower = String(make || "").trim().toLowerCase();
  const seen = new Map();
  const add = (model, meta, priority) => {
    const clean = String(model || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key) || priority < seen.get(key).priority) {
      seen.set(key, { value: clean, label: clean, meta: meta || "", priority });
    }
  };

  // Модели из каталога для выбранной марки
  const catalogModels = (canonical && CAR_CATALOG[canonical]) || [];
  catalogModels.forEach((m) => add(m, "", 1));

  // Модели из базы пользователя для этой марки (или все, если марка не выбрана)
  collectCarsFromData(clients, workOrders).forEach((car) => {
    if (!car.model) return;
    const carMake = String(car.make || "").trim().toLowerCase();
    if (!makeLower || carMake === makeLower || (canonical && canonicalizeMake(car.make) === canonical)) {
      add(car.model, makeLower ? "Из базы" : (car.make || "Из базы"), makeLower ? 0 : 2);
    }
  });

  // Если марка не выбрана и база пуста — покажем популярные модели
  if (!makeLower && seen.size < 20) {
    ["Toyota", "Volkswagen", "Kia", "Hyundai", "BMW", "Mercedes-Benz", "Skoda", "Nissan", "Chery", "Geely", "Haval"].forEach((brand) => {
      (CAR_CATALOG[brand] || []).slice(0, 5).forEach((m) => add(m, brand, 3));
    });
  }

  return Array.from(seen.values())
    .sort((a, b) => (a.priority - b.priority) || a.label.localeCompare(b.label, "ru"))
    .map(({ value, label, meta }) => ({ value, label, meta }));
}

export function getTransmissionOptions(make, model, clients, workOrders) {
  const canonical = canonicalizeMake(make);
  const modelKey = canonical && model ? (canonical.toLowerCase() + "|" + String(model).trim().toLowerCase()) : "";
  const exactPrefixes = (modelKey && MODEL_TRANSMISSIONS[modelKey]) || [];

  const seen = new Map();
  const add = (code, desc, group, priority) => {
    const clean = String(code || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key) || priority < seen.get(key).priority) {
      seen.set(key, {
        value: clean,
        label: clean,
        meta: desc || "",
        group: group || "",
        priority
      });
    }
  };

  // 1. Точные совпадения по Марке + Модели
  if (exactPrefixes.length) {
    exactPrefixes.forEach((prefix, idx) => {
      const prefixLower = prefix.toLowerCase();
      TRANSMISSION_CATALOG.forEach((item) => {
        if (item.code.toLowerCase() === prefixLower) {
          add(item.code, item.desc, "Подходит для " + canonical + " " + String(model).trim(), idx);
        }
      });
    });
  }

  // 2. Совпадения по Марке (в порядке популярности каталога)
  if (canonical) {
    TRANSMISSION_CATALOG.forEach((item, idx) => {
      if (item.makes.includes(canonical)) {
        add(item.code, item.desc, "КПП " + canonical, 50 + idx * 0.01);
      }
    });
  }

  // 3. Уже встречавшиеся КПП из базы пользователя (приоритетнее, если совпадает марка)
  collectCarsFromData(clients, workOrders).forEach((car) => {
    if (!car.transmission) return;
    const sameMake = canonical && canonicalizeMake(car.make) === canonical;
    add(car.transmission, sameMake ? "Из вашей базы (" + canonical + ")" : "Из вашей базы", sameMake ? "Из вашей базы" : "Другие КПП", sameMake ? 40 : 80);
  });

  // 4. Весь остальной каталог
  TRANSMISSION_CATALOG.forEach((item) => {
    add(item.code, item.desc, "Все КПП", 100);
  });

  return Array.from(seen.values())
    .sort((a, b) => (a.priority - b.priority) || a.label.localeCompare(b.label, "ru"))
    .map(({ value, label, meta, group }) => ({ value, label, meta, group }));
}

export function getSuggestedTransmissions(make, model, limit) {
  const max = limit || 5;
  const canonical = canonicalizeMake(make);
  if (!canonical) return [];
  const all = getTransmissionOptions(canonical, model, [], []);
  return all
    .filter((item) => item.group && item.group !== "Все КПП")
    .slice(0, max)
    .map((item) => item.value);
}

export function getYearOptions() {
  const current = new Date().getFullYear();
  const list = [];
  for (let y = current; y >= 1985; y -= 1) {
    list.push({ value: String(y), label: String(y), meta: "" });
  }
  return list;
}

export function getColorOptions() {
  return CAR_COLORS.map((color) => ({ value: color, label: color, meta: "" }));
}

export function decodeVinOffline(rawVin) {
  const check = validateVin(rawVin);
  if (!check.valid) {
    return {
      vin: check.vin,
      valid: false,
      error: check.reason,
      make: "",
      model: "",
      year: "",
      nhtsaTransmission: "",
      suggestedTransmissions: [],
      source: "offline"
    };
  }
  const wmi = check.vin.slice(0, 3);
  const make = WMI_MAP[wmi] || "";
  const year = decodeVinYear(check.vin);
  const suggestedTransmissions = getSuggestedTransmissions(make, "", 6);
  return {
    vin: check.vin,
    valid: true,
    error: "",
    make,
    model: "",
    year,
    nhtsaTransmission: "",
    suggestedTransmissions,
    source: "offline"
  };
}

export async function decodeVin(rawVin, fetchImpl) {
  const offline = decodeVinOffline(rawVin);
  if (!offline.valid) return offline;
  const fetcher = fetchImpl || (typeof fetch === "function" ? fetch : null);
  if (!fetcher) return offline;

  const url = "https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/" + encodeURIComponent(offline.vin) + "?format=json";
  let timer = null;
  try {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    if (controller) timer = setTimeout(() => controller.abort(), 5000);
    const res = await fetcher(url, controller ? { signal: controller.signal } : undefined);
    if (!res || !res.ok) return offline;
    const json = await res.json();
    const row = json && Array.isArray(json.Results) ? json.Results[0] : null;
    if (!row) return offline;

    const apiMake = canonicalizeMake(row.Make || "");
    const apiModel = String(row.Model || "").trim();
    const apiYear = /^d{4}$/.test(String(row.ModelYear || "").trim()) ? String(row.ModelYear).trim() : "";
    const transStyle = String(row.TransmissionStyle || "").trim();
    const transSpeeds = String(row.TransmissionSpeeds || "").trim();
    const nhtsaTransmission = [transSpeeds ? transSpeeds + "-ст." : "", transStyle].filter(Boolean).join(" ");

    const make = apiMake || offline.make;
    const model = apiModel || offline.model;
    const year = apiYear || offline.year;
    const suggestedTransmissions = getSuggestedTransmissions(make, model, 6);

    return {
      vin: offline.vin,
      valid: true,
      error: "",
      make,
      model,
      year,
      nhtsaTransmission,
      suggestedTransmissions,
      source: (apiMake || apiModel) ? "nhtsa" : "offline"
    };
  } catch {
    return offline;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
