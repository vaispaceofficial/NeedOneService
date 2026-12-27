
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  ShieldCheck,
  Mail,
  X,
} from "lucide-react";
import "./ProfessionalRegisterPage.css";

type Language = "en" | "te" | "hi";
type LegalDocumentType = "Terms & Conditions" | "Privacy Policy";

type PolicyDocument = {
  id?: number;
  partner_type: string;
  document_type: LegalDocumentType;
  title: string;
  content: string;
  current_version: number;
  published_at: string | null;
};

type LegalAcceptance = {
  termsDocumentId: number;
  termsVersion: number;
  privacyDocumentId: number;
  privacyVersion: number;
  acceptedAt: string;
};

type ProfessionalFormData = {
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  dob: string;
  gender: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  category: string;
  services: string[];
  experience: string;
  currentOccupation: string;
  previousEmployer: string;
  previousExperience: string;
  serviceArea: string;
  idType: string;
  idNumber: string;
  governmentId: File | null;
  addressProof: File | null;
  experienceCertificate: File | null;
  qualificationCertificate: File | null;
  workType: string;
  workingDays: string[];
  startTime: string;
  endTime: string;
  emergencyAvailability: string;
  profilePhoto: File | null;
  password: string;
  confirmPassword: string;
  terms: boolean;
  privacyAccepted: boolean;
  verificationConsent: boolean;
};

const initialForm: ProfessionalFormData = {
  fullName: "",
  mobile: "",
  whatsapp: "",
  email: "",
  dob: "",
  gender: "",
  address: "",
  city: "",
  state: "",
  pincode: "",
  category: "",
  services: [],
  experience: "",
  currentOccupation: "",
  previousEmployer: "",
  previousExperience: "",
  serviceArea: "",
  idType: "",
  idNumber: "",
  governmentId: null,
  addressProof: null,
  experienceCertificate: null,
  qualificationCertificate: null,
  workType: "",
  workingDays: [],
  startTime: "",
  endTime: "",
  emergencyAvailability: "",
  profilePhoto: null,
  password: "",
  confirmPassword: "",
  terms: false,
  privacyAccepted: false,
  verificationConsent: false,
};

const serviceOptionsByCategory: Record<string, string[]> = {
  "Home Appliances Services": [
    "Washing Machine — Top Load, Front Load, Semi-Automatic Repair & Servicing",
    "Television — LED/QLED/OLED Repair, Wall Mounting, Soundbar/Home Theatre Setup",
    "Refrigerator — Single/Double Door, Side-by-Side Repair, Compressor & Gas Filling",
    "Microwave Oven — Solo, Grill, Convection Repair & Magnetron Replacement",
    "Water Purifier — RO/UV Filter Replacement, Membrane Change & Servicing",
    "Air Conditioner (AC) — Installation, Uninstallation, Gas Charging, Jet Servicing & Repair",
    "Chimney & Hob — Deep Cleaning, Baffle Filter Replacement & Repair",
    "Geyser — Installation, Heating Element/Coil Replacement & Leakage Repair",
  ],
  "Home Repair & Maintenance Services": [
    "Electrician — Wiring, Switches, MCB Repair, Light Fitting & Fan Installation",
    "Plumber — Pipe Leaks, Tap Fittings, Water Tank Cleaning & Bathroom Sanitary Works",
    "Carpenter — Furniture Repair, Door Lock Fitting, Custom Cabinetry & Furniture Assembly",
    "Painter & Waterproofing — Interior/Exterior Painting, Wall Putty & Roof Waterproofing",
    "Pest Control — Termite, Cockroach, Bed Bugs & Mosquito Control",
    "Home Deep Cleaning — Full House Deep Cleaning, Bathroom & Kitchen Deep Cleaning",
    "Sofa & Carpet Cleaning — Shampooing, Vacuuming & Stain Removal",
    "Locksmith — Door Lock Installation, Key Duplication & Emergency Lock Opening",
  ],
  "Personal Care & Wellness Services": [
    "Men's Grooming — Haircut, Beard Styling, Shave, Charcoal/Tan Removal Facial",
    "Salon at Home for Women — Waxing, Facial, Pedicure, Manicure & Hair Spa",
    "Bridal & Event Makeup — Bridal Makeup, Party Makeup, Saree Draping & Hair Styling",
    "Mehendi Artist — Bridal & Festival Mehendi Designs",
    "Spa & Massage — Full Body Relaxation Therapy, Pain Relief Massage at Home",
    "Fitness & Wellness — Personal Gym Trainer, Yoga Instructor & Physiotherapy at Home",
  ],
  "Home Staff & Caregiving": [
    "House Maid — Part-Time & Live-In Cleaning Staff",
    "Cook / Chef — Daily Meal Preparation & Event Cooking",
    "Babysitting & Childcare — Infant & Child Care at Home",
    "Elder & Patient Care — Senior Citizen Care, Nursing Assistant & Post-Op Care",
    "Drivers — Daily, Part-Time, Outstation & On-Demand Drivers",
    "Gardener & Lawn Care — Plant Maintenance, Pruning & Landscaping",
    "Pet Care — Dog Walker, Pet Grooming & Sitting",
    "Security Guard — Residential Watchman & Security Personnel",
  ],
  "EduTech & Home Tutors": [
    "School Tuition — Primary (Class 1–5), High School (Class 6–10) - All Subjects",
    "Competitive Exam Coaching — IIT-JEE, NEET, EAPCET/EAMCET Tutors",
    "Higher Education — B.Tech / Degree Tutors (Mathematics, Physics, Computer Science)",
    "Language & Skill Classes — Spoken English, Music, Dance & Coding for Kids",
  ],
};

const serviceCategories = Object.keys(serviceOptionsByCategory);

const workingDayValues = [
  "Monday", "Tuesday", "Wednesday", "Thursday",
  "Friday", "Saturday", "Sunday",
];

const experienceValues = [
  "Fresher",
  "Less than 1 year",
  "1–2 years",
  "3–5 years",
  "6–10 years",
  "More than 10 years",
];

const genderValues = [
  "Male", "Female", "Other", "Prefer not to say",
];

const idValues = [
  "Aadhaar Card",
  "PAN Card",
  "Voter ID",
  "Driving Licence",
  "Passport",
  "Other Government ID",
];

const workTypeValues = [
  "Full-time", "Part-time", "Freelance", "On-demand",
];

const emergencyValues = [
  "24/7", "Yes", "No", "Advance notice required",
];

const categoryLabels: Record<string, Record<Language, string>> = {
  "Home Appliances Services": {
    en: "Home Appliances Services",
    te: "గృహోపకరణాల సేవలు",
    hi: "घरेलू उपकरण सेवाएँ",
  },
  "Home Repair & Maintenance Services": {
    en: "Home Repair & Maintenance Services",
    te: "ఇంటి మరమ్మత్తులు మరియు నిర్వహణ సేవలు",
    hi: "घर की मरम्मत और रखरखाव सेवाएँ",
  },
  "Personal Care & Wellness Services": {
    en: "Personal Care & Wellness Services",
    te: "వ్యక్తిగత సంరక్షణ మరియు వెల్‌నెస్ సేవలు",
    hi: "व्यक्तिगत देखभाल और वेलनेस सेवाएँ",
  },
  "Home Staff & Caregiving": {
    en: "Home Staff & Caregiving",
    te: "గృహ సిబ్బంది మరియు సంరక్షణ",
    hi: "घरेलू स्टाफ और देखभाल सेवाएँ",
  },
  "EduTech & Home Tutors": {
    en: "EduTech & Home Tutors",
    te: "ఎడ్యుటెక్ మరియు హోమ్ ట్యూటర్లు",
    hi: "एडुटेक और होम ट्यूटर",
  },
};

const translations = {
  en: {
    language: "Language",
    english: "English",
    telugu: "Telugu",
    hindi: "Hindi",
    signIn: "Already registered?",
    login: "Sign in",
    network: "NeedOneService PROFESSIONAL NETWORK",
    eyebrow: "PROFESSIONAL REGISTRATION",
    heading: "Showcase your skills.",
    brand: "NeedOneService",
    intro: "Join the NeedOneService professional network to connect with customers, showcase your expertise and grow your service business.",
    secure: "Secure registration",
    step: "STEP",
    of: "OF",
    personalTitle: "Personal information",
    personalDesc: "Tell us about yourself and how customers can contact you.",
    addressTitle: "Address & location",
    addressDesc: "Provide your address and the areas you serve.",
    professionalTitle: "Professional details",
    professionalDesc: "Describe your skills, services and experience.",
    verificationTitle: "Identity verification",
    verificationDesc: "Provide your identification details and supporting documents.",
    availabilityTitle: "Work availability",
    availabilityDesc: "Tell us when you work and whether you accept emergency requests.",
    securityTitle: "Account & consent",
    securityDesc: "Create your password and review the required consent statements.",
    fullName: "Full name",
    fullNameHint: "Enter your full name",
    mobile: "Mobile number",
    mobileHint: "10-digit mobile number",
    whatsapp: "WhatsApp number",
    whatsappHint: "WhatsApp number, if different",
    email: "Email address",
    emailHint: "professional@example.com",
    dob: "Date of birth",
    gender: "Gender",
    choose: "Select an option",
    address: "Full address",
    addressHint: "House / street, area and landmark",
    city: "City",
    cityHint: "Enter your city",
    state: "State",
    stateHint: "Enter your state",
    pincode: "PIN code",
    pincodeHint: "6-digit PIN code",
    category: "Professional category",
    categoryHint: "Select your main service category",
    services: "Services you provide",
    servicesHint: "Select all services you offer. You can choose multiple options.",
    experience: "Years of experience",
    experienceHint: "Select your experience",
    currentOccupation: "Current occupation",
    occupationHint: "e.g. Independent technician",
    previousEmployer: "Previous employer",
    employerHint: "Company or employer name, if applicable",
    previousExperience: "Previous experience",
    previousExperienceHint: "Describe your previous work experience",
    serviceArea: "Service area",
    serviceAreaHint: "Areas or localities you serve",
    idType: "Government ID type",
    idNumber: "Government ID number",
    idNumberHint: "Enter the ID number",
    governmentId: "Government ID document",
    addressProof: "Address proof",
    experienceCertificate: "Experience certificate",
    qualificationCertificate: "Qualification certificate",
    documentHint: "PDF, JPG or PNG — up to 5 MB",
    profilePhoto: "Profile photo",
    profilePhotoHint: "Optional — JPG, PNG or WEBP",
    workType: "Work type",
    workingDays: "Working days",
    startTime: "Start time",
    endTime: "End time",
    emergencyAvailability: "Emergency availability",
    password: "Create password",
    passwordHint: "Minimum 8 characters",
    confirmPassword: "Confirm password",
    confirmHint: "Re-enter your password",
    termsStart: "I agree to the",
    termsLink: "Terms & Conditions",
    and: "and",
    privacyLink: "Privacy Policy",
    termsEnd: ".",
    consent: "I consent to NeedOneService reviewing my professional details and documents for registration and verification.",
    securityNote: "Use a strong password and upload only documents you are authorized to share.",
    back: "Back",
    next: "Save & Continue",
    submit: "Create Professional Profile",
    safe: "Your details should be handled securely",
    help: "Need help with registration?",
    contact: "Contact our team",
    successEyebrow: "REGISTRATION COMPLETED",
    successTitle: "Your professional journey starts here.",
    successDesc: "You have completed this registration form. Your information has not been sent to a server yet.",
    summary: "Registration summary",
    professional: "Professional",
    categorySummary: "Category",
    frontendNote: "Frontend demonstration only. Backend integration is required to submit and save your details.",
    home: "Back to Home",
    chooseFile: "Choose a document",
    required: "This field is required.",
    invalidMobile: "Enter a valid 10-digit Indian mobile number.",
    invalidEmail: "Enter a valid email address.",
    invalidPincode: "Enter a valid 6-digit PIN code.",
    invalidDate: "Enter a valid date of birth.",
    invalidTime: "End time must be later than start time.",
    passwordShort: "Use at least 8 characters.",
    passwordMismatch: "Passwords do not match.",
    acceptTerms: "You must accept the Terms & Conditions.",
    acceptConsent: "Please consent to professional verification.",
    fileSize: "File size must be 5 MB or less.",
    uploadImage: "Choose a JPG, PNG or WEBP image.",
    uploadDoc: "Choose a PDF, JPG or PNG document.",
    genderOptions: ["Male", "Female", "Other", "Prefer not to say"],
    experienceOptions: experienceValues,
    idOptions: idValues,
    workTypeOptions: workTypeValues,
    emergencyOptions: emergencyValues,
    days: workingDayValues,
    stepNames: [
      "Personal information",
      "Address & location",
      "Professional details",
      "Identity verification",
      "Work availability",
      "Account & consent",
    ],
  },
  te: {
    language: "భాష",
    english: "English",
    telugu: "తెలుగు",
    hindi: "हिन्दी",
    signIn: "ఇప్పటికే ఖాతా ఉందా?",
    login: "లాగిన్",
    network: "మా ప్రొఫెషనల్ నెట్‌వర్క్‌లో చేరండి",
    eyebrow: "ప్రొఫెషనల్ నమోదు",
    heading: "మీ నైపుణ్యాలను ప్రదర్శించండి.",
    brand: "ONE SERVICE",
    intro: "మా ప్రొఫెషనల్ నెట్‌వర్క్‌లో చేరి కస్టమర్లను చేరుకోండి, మీ నైపుణ్యాలను ప్రదర్శించండి.",
    secure: "సురక్షిత ప్రొఫెషనల్ నమోదు",
    step: "దశ",
    of: "లో",
    personalTitle: "వ్యక్తిగత వివరాలు",
    personalDesc: "మీ గురించి మరియు మిమ్మల్ని ఎలా సంప్రదించాలో తెలియజేయండి.",
    addressTitle: "చిరునామా మరియు ప్రాంతం",
    addressDesc: "మీ చిరునామా మరియు మీరు సేవలు అందించే ప్రాంతాలను నమోదు చేయండి.",
    professionalTitle: "వృత్తిపరమైన వివరాలు",
    professionalDesc: "మీ నైపుణ్యాలు, సేవలు మరియు అనుభవాన్ని వివరించండి.",
    verificationTitle: "గుర్తింపు ధృవీకరణ",
    verificationDesc: "గుర్తింపు వివరాలు మరియు అవసరమైన పత్రాలను అందించండి.",
    availabilityTitle: "పని లభ్యత",
    availabilityDesc: "మీ పని రోజులు, సమయాలు మరియు అత్యవసర సేవల లభ్యతను తెలియజేయండి.",
    securityTitle: "ఖాతా మరియు సమ్మతి",
    securityDesc: "పాస్‌వర్డ్‌ను సృష్టించి అవసరమైన సమ్మతులను అంగీకరించండి.",
    fullName: "పూర్తి పేరు",
    fullNameHint: "మీ పూర్తి పేరును నమోదు చేయండి",
    mobile: "మొబైల్ నంబర్",
    mobileHint: "10 అంకెల మొబైల్ నంబర్",
    whatsapp: "WhatsApp నంబర్",
    whatsappHint: "వేరే WhatsApp నంబర్ ఉంటే నమోదు చేయండి",
    email: "ఇమెయిల్ చిరునామా",
    emailHint: "మీ ఇమెయిల్‌ను నమోదు చేయండి",
    dob: "పుట్టిన తేదీ",
    gender: "లింగం",
    choose: "ఎంచుకోండి",
    address: "పూర్తి చిరునామా",
    addressHint: "ఇంటి నంబర్, వీధి, ప్రాంతం, గుర్తింపు స్థలం",
    city: "నగరం",
    cityHint: "మీ నగరాన్ని నమోదు చేయండి",
    state: "రాష్ట్రం",
    stateHint: "మీ రాష్ట్రాన్ని నమోదు చేయండి",
    pincode: "పిన్‌కోడ్",
    pincodeHint: "6 అంకెల పిన్‌కోడ్",
    category: "వృత్తి విభాగం",
    categoryHint: "మీ ప్రధాన సేవా విభాగాన్ని ఎంచుకోండి",
    services: "మీరు అందించే సేవలు",
    servicesHint: "మీరు అందించే అన్ని సేవలను ఎంచుకోండి. ఒకటి కంటే ఎక్కువ ఎంచుకోవచ్చు.",
    experience: "పని అనుభవం",
    experienceHint: "మీ అనుభవాన్ని ఎంచుకోండి",
    currentOccupation: "ప్రస్తుత వృత్తి",
    occupationHint: "ఉదా. స్వతంత్ర టెక్నీషియన్",
    previousEmployer: "మునుపటి యజమాని",
    employerHint: "సంస్థ లేదా యజమాని పేరు",
    previousExperience: "మునుపటి పని అనుభవం",
    previousExperienceHint: "మీ మునుపటి పని అనుభవాన్ని వివరించండి",
    serviceArea: "సేవలు అందించే ప్రాంతం",
    serviceAreaHint: "మీరు సేవలు అందించే ప్రాంతాలు",
    idType: "ప్రభుత్వ గుర్తింపు పత్రం",
    idNumber: "గుర్తింపు పత్రం నంబర్",
    idNumberHint: "పత్రం నంబర్‌ను నమోదు చేయండి",
    governmentId: "ప్రభుత్వ గుర్తింపు పత్రం",
    addressProof: "చిరునామా రుజువు",
    experienceCertificate: "అనుభవ ధృవీకరణ పత్రం",
    qualificationCertificate: "విద్యార్హత ధృవీకరణ పత్రం",
    documentHint: "PDF, JPG లేదా PNG — గరిష్ఠంగా 5 MB",
    profilePhoto: "ప్రొఫైల్ ఫోటో",
    profilePhotoHint: "ఐచ్ఛికం — JPG, PNG లేదా WEBP",
    workType: "పని విధానం",
    workingDays: "పని రోజులు",
    startTime: "ప్రారంభ సమయం",
    endTime: "ముగింపు సమయం",
    emergencyAvailability: "అత్యవసర సేవల లభ్యత",
    password: "పాస్‌వర్డ్ సృష్టించండి",
    passwordHint: "కనీసం 8 అక్షరాలు",
    confirmPassword: "పాస్‌వర్డ్‌ను నిర్ధారించండి",
    confirmHint: "పాస్‌వర్డ్‌ను మళ్లీ నమోదు చేయండి",
    termsStart: "నేను అంగీకరిస్తున్నాను:",
    termsLink: "నిబంధనలు మరియు షరతులు",
    and: "మరియు",
    privacyLink: "గోప్యతా విధానం",
    termsEnd: ".",
    consent: "నమోదు మరియు ధృవీకరణ కోసం నా వివరాలు, పత్రాలను పరిశీలించడానికి నేను సమ్మతిస్తున్నాను.",
    securityNote: "మీరు పంచుకోవడానికి అనుమతి ఉన్న పత్రాలను మాత్రమే అప్‌లోడ్ చేయండి.",
    back: "వెనక్కి",
    next: "కొనసాగించండి",
    submit: "ప్రొఫెషనల్ ప్రొఫైల్ సృష్టించండి",
    safe: "మీ వివరాలు సురక్షితంగా నిర్వహించబడాలి",
    help: "నమోదుకు సహాయం కావాలా?",
    contact: "మా బృందాన్ని సంప్రదించండి",
    required: "ఈ వివరాన్ని నమోదు చేయాలి.",
    invalidMobile: "సరైన 10 అంకెల భారతీయ మొబైల్ నంబర్‌ను నమోదు చేయండి.",
    invalidEmail: "సరైన ఇమెయిల్ చిరునామాను నమోదు చేయండి.",
    invalidPincode: "సరైన 6 అంకెల పిన్‌కోడ్‌ను నమోదు చేయండి.",
    invalidDate: "సరైన పుట్టిన తేదీని నమోదు చేయండి.",
    invalidTime: "ముగింపు సమయం ప్రారంభ సమయం కంటే తర్వాత ఉండాలి.",
    passwordShort: "పాస్‌వర్డ్ కనీసం 8 అక్షరాలు ఉండాలి.",
    passwordMismatch: "రెండు పాస్‌వర్డ్‌లు సరిపోలడం లేదు.",
    acceptTerms: "కొనసాగించడానికి నిబంధనలను అంగీకరించండి.",
    acceptConsent: "ధృవీకరణ సమ్మతిని అంగీకరించండి.",
    fileSize: "ఫైల్ పరిమాణం 5 MB లేదా అంతకంటే తక్కువ ఉండాలి.",
    uploadImage: "JPG, PNG లేదా WEBP చిత్రాన్ని ఎంచుకోండి.",
    uploadDoc: "PDF, JPG లేదా PNG పత్రాన్ని ఎంచుకోండి.",
    genderOptions: ["పురుషుడు", "స్త్రీ", "ఇతరులు", "తెలియజేయదలచుకోలేదు"],
    experienceOptions: ["అనుభవం లేదు", "1 సంవత్సరం కంటే తక్కువ", "1–2 సంవత్సరాలు", "3–5 సంవత్సరాలు", "6–10 సంవత్సరాలు", "10 సంవత్సరాల కంటే ఎక్కువ"],
    idOptions: ["ఆధార్ కార్డు", "పాన్ కార్డు", "ఓటరు గుర్తింపు కార్డు", "డ్రైవింగ్ లైసెన్స్", "పాస్‌పోర్ట్", "ఇతర ప్రభుత్వ గుర్తింపు పత్రం"],
    workTypeOptions: ["పూర్తి సమయం", "పార్ట్ టైమ్", "ఫ్రీలాన్స్", "అవసరాన్ని బట్టి"],
    emergencyOptions: ["అవును", "కాదు", "ముందస్తు సమాచారం అవసరం"],
    days: ["సోమవారం", "మంగళవారం", "బుధవారం", "గురువారం", "శుక్రవారం", "శనివారం", "ఆదివారం"],
    stepNames: ["వ్యక్తిగత వివరాలు", "చిరునామా", "వృత్తిపరమైన వివరాలు", "గుర్తింపు ధృవీకరణ", "పని లభ్యత", "ఖాతా మరియు సమ్మతి"],
  },
  hi: {
    language: "भाषा",
    english: "English",
    telugu: "తెలుగు",
    hindi: "हिन्दी",
    signIn: "पहले से खाता है?",
    login: "लॉग इन",
    network: "NEEDONESERVICE प्रोफेशनल नेटवर्क",
    eyebrow: "प्रोफेशनल पंजीकरण",
    heading: "अपने कौशल को प्रदर्शित करें।",
    brand: "NEEDONESERVICE",
    intro: "ग्राहकों से जुड़ने और अपना सेवा व्यवसाय बढ़ाने के लिए हमारे प्रोफेशनल नेटवर्क से जुड़ें।",
    secure: "सुरक्षित प्रोफेशनल पंजीकरण",
    step: "चरण",
    of: "में से",
    personalTitle: "व्यक्तिगत जानकारी",
    personalDesc: "अपने बारे में और संपर्क जानकारी बताएँ।",
    addressTitle: "पता और स्थान",
    addressDesc: "अपना पता और सेवा क्षेत्र दर्ज करें।",
    professionalTitle: "पेशेवर जानकारी",
    professionalDesc: "अपने कौशल, सेवाओं और अनुभव का विवरण दें।",
    verificationTitle: "पहचान सत्यापन",
    verificationDesc: "पहचान विवरण और आवश्यक दस्तावेज़ प्रदान करें।",
    availabilityTitle: "कार्य उपलब्धता",
    availabilityDesc: "अपने कार्य दिवस, समय और आपातकालीन उपलब्धता बताएँ।",
    securityTitle: "खाता और सहमति",
    securityDesc: "पासवर्ड बनाएँ और आवश्यक सहमति दें।",
    fullName: "पूरा नाम",
    fullNameHint: "अपना पूरा नाम दर्ज करें",
    mobile: "मोबाइल नंबर",
    mobileHint: "10 अंकों का मोबाइल नंबर",
    whatsapp: "WhatsApp नंबर",
    whatsappHint: "यदि अलग है तो WhatsApp नंबर दर्ज करें",
    email: "ईमेल पता",
    emailHint: "अपना ईमेल दर्ज करें",
    dob: "जन्म तिथि",
    gender: "लिंग",
    choose: "विकल्प चुनें",
    address: "पूरा पता",
    addressHint: "मकान नंबर, सड़क, क्षेत्र और पहचान स्थल",
    city: "शहर",
    cityHint: "अपने शहर का नाम दर्ज करें",
    state: "राज्य",
    stateHint: "अपने राज्य का नाम दर्ज करें",
    pincode: "पिनकोड",
    pincodeHint: "6 अंकों का पिनकोड",
    category: "पेशेवर श्रेणी",
    categoryHint: "अपनी मुख्य सेवा श्रेणी चुनें",
    services: "आपके द्वारा प्रदान की जाने वाली सेवाएँ",
    servicesHint: "अपनी सभी सेवाएँ चुनें। आप एक से अधिक विकल्प चुन सकते हैं।",
    experience: "कार्य अनुभव",
    experienceHint: "अपना अनुभव चुनें",
    currentOccupation: "वर्तमान पेशा",
    occupationHint: "उदा. स्वतंत्र तकनीशियन",
    previousEmployer: "पिछला नियोक्ता",
    employerHint: "कंपनी या नियोक्ता का नाम",
    previousExperience: "पिछला कार्य अनुभव",
    previousExperienceHint: "अपने पिछले कार्य अनुभव का विवरण दें",
    serviceArea: "सेवा क्षेत्र",
    serviceAreaHint: "वे क्षेत्र जहाँ आप सेवाएँ प्रदान करते हैं",
    idType: "सरकारी पहचान पत्र का प्रकार",
    idNumber: "पहचान पत्र संख्या",
    idNumberHint: "पहचान पत्र संख्या दर्ज करें",
    governmentId: "सरकारी पहचान दस्तावेज़",
    addressProof: "पते का प्रमाण",
    experienceCertificate: "अनुभव प्रमाणपत्र",
    qualificationCertificate: "योग्यता प्रमाणपत्र",
    documentHint: "PDF, JPG या PNG — अधिकतम 5 MB",
    profilePhoto: "प्रोफ़ाइल फ़ोटो",
    profilePhotoHint: "वैकल्पिक — JPG, PNG या WEBP",
    workType: "कार्य का प्रकार",
    workingDays: "कार्य दिवस",
    startTime: "शुरू होने का समय",
    endTime: "समाप्त होने का समय",
    emergencyAvailability: "आपातकालीन उपलब्धता",
    password: "पासवर्ड बनाएँ",
    passwordHint: "कम से कम 8 अक्षर",
    confirmPassword: "पासवर्ड की पुष्टि करें",
    confirmHint: "पासवर्ड दोबारा दर्ज करें",
    termsStart: "मैं सहमत हूँ:",
    termsLink: "नियम और शर्तें",
    and: "और",
    privacyLink: "गोपनीयता नीति",
    termsEnd: "।",
    consent: "मैं पंजीकरण और सत्यापन के लिए अपनी जानकारी तथा दस्तावेज़ों की समीक्षा की सहमति देता/देती हूँ।",
    securityNote: "केवल वही दस्तावेज़ अपलोड करें जिन्हें साझा करने की आपको अनुमति है।",
    back: "वापस",
    next: "आगे बढ़ें",
    submit: "प्रोफेशनल प्रोफ़ाइल बनाएँ",
    safe: "आपकी जानकारी सुरक्षित रूप से संभाली जानी चाहिए",
    help: "पंजीकरण में मदद चाहिए?",
    contact: "हमारी टीम से संपर्क करें",
    required: "यह जानकारी आवश्यक है।",
    invalidMobile: "सही 10 अंकों का भारतीय मोबाइल नंबर दर्ज करें।",
    invalidEmail: "सही ईमेल पता दर्ज करें।",
    invalidPincode: "सही 6 अंकों का पिनकोड दर्ज करें।",
    invalidDate: "सही जन्म तिथि दर्ज करें।",
    invalidTime: "समाप्ति का समय शुरू होने के समय के बाद होना चाहिए।",
    passwordShort: "पासवर्ड कम से कम 8 अक्षरों का होना चाहिए।",
    passwordMismatch: "दोनों पासवर्ड मेल नहीं खाते।",
    acceptTerms: "आगे बढ़ने के लिए नियम और शर्तें स्वीकार करें।",
    acceptConsent: "कृपया सत्यापन की सहमति स्वीकार करें।",
    fileSize: "फ़ाइल का आकार 5 MB या उससे कम होना चाहिए।",
    uploadImage: "JPG, PNG या WEBP छवि चुनें।",
    uploadDoc: "PDF, JPG या PNG दस्तावेज़ चुनें।",
    genderOptions: ["पुरुष", "महिला", "अन्य", "बताना नहीं चाहते"],
    experienceOptions: ["नया / अनुभव नहीं", "1 वर्ष से कम", "1–2 वर्ष", "3–5 वर्ष", "6–10 वर्ष", "10 वर्ष से अधिक"],
    idOptions: ["आधार कार्ड", "पैन कार्ड", "मतदाता पहचान पत्र", "ड्राइविंग लाइसेंस", "पासपोर्ट", "अन्य सरकारी पहचान दस्तावेज़"],
    workTypeOptions: ["पूर्णकालिक", "अंशकालिक", "फ्रीलांस", "आवश्यकतानुसार"],
    emergencyOptions: ["हाँ", "नहीं", "पहले से सूचना आवश्यक"],
    days: ["सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार", "रविवार"],
    stepNames: ["व्यक्तिगत जानकारी", "पता और स्थान", "पेशेवर जानकारी", "पहचान सत्यापन", "कार्य उपलब्धता", "खाता और सहमति"],
  },
} as const;

type TranslationKey = keyof typeof translations.en;

type LanguagePickerProps = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey) => string;
};

function LanguagePicker({ language, setLanguage, t }: LanguagePickerProps) {
  return (
    <div className="partner-language-picker">
      <label htmlFor="partner-language">{t("language")}</label>
      <select
        id="partner-language"
        value={language}
        onChange={(event) => setLanguage(event.target.value as Language)}
      >
        <option value="en">{t("english")}</option>
        <option value="te">{t("telugu")}</option>
        <option value="hi">{t("hindi")}</option>
      </select>
    </div>
  );
}

export default function ProfessionalRegisterPage() {
  const navigate = useNavigate();

  const [language, setLanguage] = useState<Language>("en");
  const [currentStep, setCurrentStep] = useState(0);
  const [formData, setFormData] = useState<ProfessionalFormData>(initialForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [policyDocuments, setPolicyDocuments] = useState<PolicyDocument[]>([]);
  const [policyLoading, setPolicyLoading] = useState(true);
  const [policyError, setPolicyError] = useState("");
  const [activePolicy, setActivePolicy] = useState<PolicyDocument | null>(null);
  const [legalAcceptance, setLegalAcceptance] = useState<LegalAcceptance | null>(null);

  const dictionary = translations[language];

  const t = (key: TranslationKey): string => {
    const translationsForLanguage =
      dictionary as Partial<Record<TranslationKey, unknown>>;

    const value = translationsForLanguage[key];

    if (typeof value === "string") {
      return value;
    }

    return translations.en[key] as string;
  };

  useEffect(() => {
    const controller = new AbortController();

    const fetchPolicies = async () => {
      try {
        setPolicyLoading(true);
        setPolicyError("");

        const response = await fetch(
          "/api/legal-documents/published/Professional",
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error("Unable to load published legal documents.");
        }

        const result = await response.json();

        const rawDocuments = Array.isArray(result.documents)
          ? result.documents
          : Array.isArray(result.data)
            ? result.data
            : [];

        const documents: PolicyDocument[] = rawDocuments.map(
          (item: Record<string, unknown>) => ({
            id: Number(item.document_id ?? item.id ?? 0),
            partner_type: String(item.partner_type ?? "Professional"),
            document_type: String(item.document_type) as LegalDocumentType,
            title: String(item.title ?? item.document_type ?? ""),
            content: String(item.content ?? ""),
            current_version: Number(
              item.current_version ?? item.version ?? item.version_number ?? 0
            ),
            published_at: item.published_at
              ? String(item.published_at)
              : null,
          })
        );

        const terms = documents.find(
          (document) => document.document_type === "Terms & Conditions"
        );

        const privacy = documents.find(
          (document) => document.document_type === "Privacy Policy"
        );

        if (
          !terms ||
          !privacy ||
          !terms.content.trim() ||
          !privacy.content.trim() ||
          !terms.current_version ||
          !privacy.current_version
        ) {
          throw new Error(
            "Both Professional Terms & Conditions and Privacy Policy must be published by the administrator before registration can continue."
          );
        }

        setPolicyDocuments(documents);
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;

        setPolicyDocuments([]);
        setPolicyError(
          error instanceof Error
            ? error.message
            : "Unable to load legal documents."
        );
      } finally {
        if (!controller.signal.aborted) {
          setPolicyLoading(false);
        }
      }
    };

    fetchPolicies();

    return () => controller.abort();
  }, []);

  const termsDocument = policyDocuments.find(
    (document) => document.document_type === "Terms & Conditions"
  );

  const privacyDocument = policyDocuments.find(
    (document) => document.document_type === "Privacy Policy"
  );

  const policiesReady =
    !policyLoading &&
    !policyError &&
    Boolean(termsDocument?.content.trim()) &&
    Boolean(privacyDocument?.content.trim()) &&
    Boolean(termsDocument?.current_version) &&
    Boolean(privacyDocument?.current_version);

  const updateField = <K extends keyof ProfessionalFormData>(
    key: K,
    value: ProfessionalFormData[K]
  ) => {
    setFormData((previous) => ({ ...previous, [key]: value }));

    setErrors((previous) => {
      const next = { ...previous };
      delete next[key];
      if (key === "password") delete next.confirmPassword;
      if (key === "startTime" || key === "endTime") {
        delete next.startTime;
        delete next.endTime;
      }
      return next;
    });
  };

  const handlePolicyCheckbox = (
    documentType: LegalDocumentType,
    checked: boolean
  ) => {
    const document =
      documentType === "Terms & Conditions"
        ? termsDocument
        : privacyDocument;

    if (!checked) {
      setLegalAcceptance(null);

      if (documentType === "Terms & Conditions") {
        updateField("terms", false);
        updateField("privacyAccepted", false);
      } else {
        updateField("privacyAccepted", false);
      }

      return;
    }

    if (!policiesReady || !termsDocument || !privacyDocument || !document) {
      setErrors((previous) => ({
        ...previous,
        policy: "Both published legal documents must be available before consent can be given.",
      }));
      return;
    }

    if (documentType === "Terms & Conditions") {
      updateField("terms", true);
    } else {
      updateField("privacyAccepted", true);
    }

    setLegalAcceptance({
      termsDocumentId: Number(termsDocument.id),
      termsVersion: termsDocument.current_version,
      privacyDocumentId: Number(privacyDocument.id),
      privacyVersion: privacyDocument.current_version,
      acceptedAt: new Date().toISOString(),
    });
  };

  const validateStep = (step: number): boolean => {
    const nextErrors: Record<string, string> = {};

    const required = (key: keyof ProfessionalFormData) => {
      const value = formData[key];

      if (
        value === "" ||
        value === null ||
        value === undefined ||
        (Array.isArray(value) && value.length === 0)
      ) {
        nextErrors[key] = t("required");
      }
    };

    if (step === 0) {
      required("fullName");
      required("mobile");
      required("email");
      required("dob");
      required("gender");

      if (formData.mobile && !/^[6-9]\d{9}$/.test(formData.mobile.trim())) {
        nextErrors.mobile = t("invalidMobile");
      }

      if (formData.whatsapp && !/^[6-9]\d{9}$/.test(formData.whatsapp.trim())) {
        nextErrors.whatsapp = t("invalidMobile");
      }

      if (
        formData.email &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())
      ) {
        nextErrors.email = t("invalidEmail");
      }

      if (formData.dob) {
        const birthDate = new Date(`${formData.dob}T00:00:00`);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (Number.isNaN(birthDate.getTime()) || birthDate >= today) {
          nextErrors.dob = t("invalidDate");
        }
      }
    }

    if (step === 1) {
      required("address");
      required("city");
      required("state");
      required("pincode");

      if (formData.pincode && !/^\d{6}$/.test(formData.pincode.trim())) {
        nextErrors.pincode = t("invalidPincode");
      }
    }

    if (step === 2) {
      required("category");
      required("services");
      required("experience");
    }

    if (step === 3) {
      required("idType");
      required("idNumber");
      required("governmentId");
      required("addressProof");
    }

    if (step === 4) {
      required("serviceArea");
      required("workType");
      required("workingDays");
      required("startTime");
      required("endTime");
      required("emergencyAvailability");

      if (
        formData.startTime &&
        formData.endTime &&
        formData.startTime >= formData.endTime
      ) {
        nextErrors.endTime = t("invalidTime");
      }
    }

    if (step === 5) {
      required("password");
      required("confirmPassword");

      if (formData.password && formData.password.length < 8) {
        nextErrors.password = t("passwordShort");
      }

      if (
        formData.password &&
        formData.confirmPassword &&
        formData.password !== formData.confirmPassword
      ) {
        nextErrors.confirmPassword = t("passwordMismatch");
      }

      if (!formData.terms || !legalAcceptance) {
        nextErrors.terms = t("acceptTerms");
      }

      if (!formData.verificationConsent) {
        nextErrors.verificationConsent = t("acceptConsent");
      }

      if (!policiesReady) {
        nextErrors.policy =
          policyError ||
          "Both published legal documents must be available before registration.";
      }
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const goNext = () => {
    if (!validateStep(currentStep)) return;
    setCurrentStep((step) => Math.min(step + 1, 5));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setErrors({});
    setCurrentStep((step) => Math.max(step - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };


  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (isSubmitting) return;
    if (!validateStep(5)) return;

    if (!legalAcceptance || !termsDocument || !privacyDocument) {
      setErrors((previous) => ({
        ...previous,
        terms: "Please accept the current published legal documents.",
      }));
      return;
    }

    setIsSubmitting(true);
    setErrors((previous) => {
      const next = { ...previous };
      delete next.submission;
      return next;
    });

    try {
      const response = await fetch("/api/professionals/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName: formData.fullName.trim(),
          mobile: formData.mobile.trim(),
          whatsapp: formData.whatsapp.trim(),
          email: formData.email.trim(),
          dob: formData.dob,
          gender: formData.gender,
          address: formData.address.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          pincode: formData.pincode.trim(),
          category: formData.category,
          services: [...formData.services],
          experience: formData.experience,
          currentOccupation: formData.currentOccupation,
          previousEmployer: formData.previousEmployer,
          previousExperience: formData.previousExperience,
          serviceArea: formData.serviceArea.trim(),
          idType: formData.idType,
          workType: formData.workType,
          workingDays: [...formData.workingDays],
          startTime: formData.startTime,
          endTime: formData.endTime,
          emergencyAvailability: formData.emergencyAvailability,
          verificationConsent: formData.verificationConsent,
          password: formData.password,
          confirmPassword: formData.confirmPassword,
          legalAcceptance: {
            termsAccepted: true,
            termsDocumentId: legalAcceptance.termsDocumentId,
            termsVersion: legalAcceptance.termsVersion,
            privacyAccepted: true,
            privacyDocumentId: legalAcceptance.privacyDocumentId,
            privacyVersion: legalAcceptance.privacyVersion,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success || !result.professional) {
        throw new Error(
          result.message || "Professional registration failed. Please try again."
        );
      }

      const professional = result.professional;

      const application = {
        id: String(professional.id),
        professionalCode: professional.professionalCode,
        fullName: professional.fullName,
        mobile: professional.mobile,
        email: professional.email,
        city: professional.city,
        state: professional.state,
        category: professional.category,
        services: [...formData.services],
        experience: formData.experience,
        workType: formData.workType,
        workingDays: [...formData.workingDays],
        serviceArea: formData.serviceArea.trim(),
        legalAcceptance: {
          termsAccepted: true,
          termsVersion: legalAcceptance.termsVersion,
          termsTitle: termsDocument.title,
          privacyAccepted: true,
          privacyVersion: legalAcceptance.privacyVersion,
          privacyTitle: privacyDocument.title,
          acceptedAt: legalAcceptance.acceptedAt,
        },
        submittedAt: professional.submittedAt || new Date().toISOString(),
        status: professional.status || "Pending",
      };

      localStorage.setItem(
        "oneservice_professional_application",
        JSON.stringify(application)
      );

      localStorage.setItem("oneservice_professional_notice", "true");

      window.dispatchEvent(
        new Event("oneservice-professional-change")
      );

      navigate("/profile", { replace: true });
    } catch (error) {
      setErrors((previous) => ({
        ...previous,
        submission:
          error instanceof Error
            ? error.message
            : "Unable to submit your application. Please try again.",
      }));
    } finally {
      setIsSubmitting(false);
    }
  };


  const inputClass = (key: string) =>
    `partner-input${errors[key] ? " partner-input-error" : ""}`;

  const renderError = (key: string) =>
    errors[key] ? (
      <span className="partner-error" role="alert">
        {errors[key]}
      </span>
    ) : null;

  const renderInput = (
    key: keyof ProfessionalFormData,
    label: string,
    placeholder: string,
    type = "text"
  ) => {
    const value = formData[key];

    return (
      <div className="partner-field" key={key}>
        <label className="partner-label" htmlFor={key}>
          {label}
        </label>

        <input
          id={key}
          className={inputClass(key)}
          type={type}
          value={typeof value === "string" ? value : ""}
          placeholder={placeholder}
          onChange={(event) =>
            updateField(key, event.target.value as never)
          }
          aria-invalid={Boolean(errors[key])}
          aria-describedby={errors[key] ? `${key}-error` : undefined}
          autoComplete={
            key === "fullName"
              ? "name"
              : key === "mobile" || key === "whatsapp"
                ? "tel"
                : key === "email"
                  ? "email"
                  : key === "address"
                    ? "street-address"
                    : "off"
          }
        />

        {errors[key] && (
          <span id={`${key}-error`} className="partner-error" role="alert">
            {errors[key]}
          </span>
        )}
      </div>
    );
  };

  const renderSelect = (
    key: keyof ProfessionalFormData,
    label: string,
    options: readonly string[],
    optionLabels?: readonly string[]
  ) => {
    const value = formData[key];

    return (
      <div className="partner-field" key={key}>
        <label className="partner-label" htmlFor={key}>
          {label}
        </label>

        <select
          id={key}
          className={inputClass(key)}
          value={typeof value === "string" ? value : ""}
          onChange={(event) => {
            const nextValue = event.target.value;

            if (key === "category") {
              setFormData((previous) => ({
                ...previous,
                category: nextValue,
                services: [],
              }));

              setErrors((previous) => {
                const next = { ...previous };
                delete next.category;
                delete next.services;
                return next;
              });
            } else {
              updateField(key, nextValue as never);
            }
          }}
          aria-invalid={Boolean(errors[key])}
          aria-describedby={errors[key] ? `${key}-error` : undefined}
        >
          <option value="">{t("choose")}</option>
          {options.map((option, index) => (
            <option key={option} value={option}>
              {optionLabels?.[index] ?? option}
            </option>
          ))}
        </select>

        {errors[key] && (
          <span id={`${key}-error`} className="partner-error" role="alert">
            {errors[key]}
          </span>
        )}
      </div>
    );
  };

  const renderFileInput = (
    key:
      | "governmentId"
      | "addressProof"
      | "experienceCertificate"
      | "qualificationCertificate"
      | "profilePhoto",
    label: string,
    accept: string,
    imageOnly = false
  ) => (
    <div className="partner-field" key={key}>
      <label className="partner-label" htmlFor={key}>
        {label}
      </label>

      <input
        id={key}
        className={inputClass(key)}
        type="file"
        accept={accept}
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;

          if (!file) {
            updateField(key, null);
            return;
          }

          if (file.size > 5 * 1024 * 1024) {
            setErrors((previous) => ({
              ...previous,
              [key]: t("fileSize"),
            }));
            event.target.value = "";
            return;
          }

          const allowedTypes = imageOnly
            ? ["image/jpeg", "image/png", "image/webp"]
            : ["application/pdf", "image/jpeg", "image/png"];

          if (!allowedTypes.includes(file.type)) {
            setErrors((previous) => ({
              ...previous,
              [key]: imageOnly ? t("uploadImage") : t("uploadDoc"),
            }));
            event.target.value = "";
            return;
          }

          updateField(key, file);
        }}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `${key}-error` : undefined}
      />

      {formData[key] && (
        <p className="partner-field-hint">{formData[key]?.name}</p>
      )}

      {errors[key] && (
        <span id={`${key}-error`} className="partner-error" role="alert">
          {errors[key]}
        </span>
      )}
    </div>
  );

  const renderCheckbox = (
    key: "verificationConsent",
    label: string
  ) => (
    <label className="partner-checkbox" key={key}>
      <input
        type="checkbox"
        checked={formData[key]}
        onChange={(event) => updateField(key, event.target.checked)}
        aria-invalid={Boolean(errors[key])}
      />
      <span>
        {label}
        {renderError(key)}
      </span>
    </label>
  );

  const renderDayOptions = () => (
    <div className="partner-field partner-full-width">
      <span className="partner-label">{t("workingDays")}</span>

      <div className="partner-chip-group">
        {workingDayValues.map((day, index) => {
          const selected = formData.workingDays.includes(day);

          return (
            <button
              type="button"
              key={day}
              className={`partner-chip${selected ? " active" : ""}`}
              aria-pressed={selected}
              onClick={() => {
                const updated = selected
                  ? formData.workingDays.filter((item) => item !== day)
                  : [...formData.workingDays, day];

                updateField("workingDays", updated);
              }}
            >
              {selected && <Check size={14} />}
              {dictionary.days[index]}
            </button>
          );
        })}
      </div>

      {renderError("workingDays")}
    </div>
  );

  const stepTitles = [
    t("personalTitle"),
    t("addressTitle"),
    t("professionalTitle"),
    t("verificationTitle"),
    t("availabilityTitle"),
    t("securityTitle"),
  ];

  const stepDescriptions = [
    t("personalDesc"),
    t("addressDesc"),
    t("professionalDesc"),
    t("verificationDesc"),
    t("availabilityDesc"),
    t("securityDesc"),
  ];

  const openPolicy = (type: LegalDocumentType) => {
    const document =
      type === "Terms & Conditions" ? termsDocument : privacyDocument;

    if (document) setActivePolicy(document);
  };

  return (
    <main className="partner-page">
      <div className="partner-shell">
        <header className="partner-topbar">
          <div className="partner-topbar-actions">
            <LanguagePicker
              language={language}
              setLanguage={setLanguage}
              t={t}
            />

            <span className="partner-signin">
              {t("signIn")} <Link to="/login">{t("login")}</Link>
            </span>
          </div>
        </header>

        <section className="partner-hero">
          <div className="partner-hero-copy">
            <span className="partner-eyebrow">{t("eyebrow")}</span>
            <h1>{t("heading")}</h1>
            <p>{t("intro")}</p>
          </div>

          <div className="partner-secure-row">
            <div className="partner-secure-label">
              <ShieldCheck size={17} />
              <span>{t("secure")}</span>
            </div>
          </div>
        </section>

        <section className="partner-form-card">
          <div className="partner-progress-header">
            <div>
              <span className="partner-step-counter">
                {t("step")} {currentStep + 1} {t("of")} 6
              </span>
              <h2>{stepTitles[currentStep]}</h2>
              <p>{stepDescriptions[currentStep]}</p>
            </div>

            <span className="partner-progress-percent">
              {Math.round(((currentStep + 1) / 6) * 100)}%
            </span>
          </div>

          <div
            className="partner-progress-track"
            role="progressbar"
            aria-label="Registration progress"
            aria-valuemin={0}
            aria-valuemax={6}
            aria-valuenow={currentStep + 1}
          >
            <div
              className="partner-progress-fill"
              style={{
                width: `${((currentStep + 1) / 6) * 100}%`,
              }}
            />
          </div>

          <div className="partner-stepper">
            {dictionary.stepNames.map((name, index) => (
              <button
                type="button"
                key={name}
                className={`partner-step-item${index === currentStep ? " active" : ""}${index < currentStep ? " completed" : ""}`}
                onClick={() => {
                  if (index < currentStep) {
                    setCurrentStep(index);
                    setErrors({});
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                disabled={index >= currentStep}
                aria-current={index === currentStep ? "step" : undefined}
              >
                <span className="partner-step-number">
                  {index < currentStep ? <Check size={15} /> : index + 1}
                </span>
                <span className="partner-step-name">{name}</span>
              </button>
            ))}
          </div>

          <form
            className="partner-form"
            noValidate
            onSubmit={(event) => {
              if (currentStep < 5) {
                event.preventDefault();
                goNext();
              } else {
                handleSubmit(event);
              }
            }}
          >
            {errors.submission && (
              <div className="partner-error" role="alert">
                {errors.submission}
              </div>
            )}

            {currentStep === 0 && (
              <div className="partner-form-grid">
                {renderFileInput(
                  "profilePhoto",
                  t("profilePhoto"),
                  "image/jpeg,image/png,image/webp",
                  true
                )}

                <p className="partner-field-hint partner-full-width">
                  {t("profilePhotoHint")}
                </p>

                {renderInput("fullName", t("fullName"), t("fullNameHint"))}
                {renderInput("mobile", t("mobile"), t("mobileHint"), "tel")}
                {renderInput("whatsapp", t("whatsapp"), t("whatsappHint"), "tel")}
                {renderInput("email", t("email"), t("emailHint"), "email")}
                {renderInput("dob", t("dob"), "", "date")}

                {renderSelect(
                  "gender",
                  t("gender"),
                  genderValues,
                  dictionary.genderOptions
                )}
              </div>
            )}

            {currentStep === 1 && (
              <div className="partner-form-grid">
                {renderInput("address", t("address"), t("addressHint"))}
                {renderInput("city", t("city"), t("cityHint"))}
                {renderInput("state", t("state"), t("stateHint"))}
                {renderInput("pincode", t("pincode"), t("pincodeHint"), "text")}
              </div>
            )}

            {currentStep === 2 && (
              <div className="partner-form-grid">
                {renderSelect(
                  "category",
                  t("category"),
                  serviceCategories,
                  serviceCategories.map(
                    (category) =>
                      categoryLabels[category]?.[language] ?? category
                  )
                )}

                <div className="partner-field partner-full-width">
                  <span className="partner-label">{t("services")}</span>
                  <p className="partner-services-hint">{t("servicesHint")}</p>

                  <div className="partner-chip-group">
                    {(serviceOptionsByCategory[formData.category] ?? []).map(
                      (service) => {
                        const selected = formData.services.includes(service);

                        return (
                          <button
                            type="button"
                            key={service}
                            className={`partner-chip${selected ? " active" : ""}`}
                            aria-pressed={selected}
                            onClick={() => {
                              const updated = selected
                                ? formData.services.filter(
                                  (item) => item !== service
                                )
                                : [...formData.services, service];

                              updateField("services", updated);
                            }}
                          >
                            {selected && <Check size={14} />}
                            {service}
                          </button>
                        );
                      }
                    )}
                  </div>

                  {formData.services.length > 0 && (
                    <p className="partner-selected-count">
                      {formData.services.length} service
                      {formData.services.length !== 1 ? "s" : ""} selected
                    </p>
                  )}

                  {renderError("services")}
                </div>

                {renderSelect(
                  "experience",
                  t("experience"),
                  experienceValues,
                  dictionary.experienceOptions
                )}

                {renderInput(
                  "currentOccupation",
                  t("currentOccupation"),
                  t("occupationHint")
                )}

                {renderInput(
                  "previousEmployer",
                  t("previousEmployer"),
                  t("employerHint")
                )}

                <div className="partner-field partner-full-width">
                  <label
                    className="partner-label"
                    htmlFor="previousExperience"
                  >
                    {t("previousExperience")}
                  </label>

                  <textarea
                    id="previousExperience"
                    className={inputClass("previousExperience")}
                    value={formData.previousExperience}
                    placeholder={t("previousExperienceHint")}
                    onChange={(event) =>
                      updateField("previousExperience", event.target.value)
                    }
                    rows={3}
                  />

                  {renderError("previousExperience")}
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="partner-form-grid">
                {renderSelect(
                  "idType",
                  t("idType"),
                  idValues,
                  dictionary.idOptions
                )}

                {renderInput("idNumber", t("idNumber"), t("idNumberHint"))}

                {renderFileInput(
                  "governmentId",
                  t("governmentId"),
                  ".pdf,.jpg,.jpeg,.png"
                )}

                {renderFileInput(
                  "addressProof",
                  t("addressProof"),
                  ".pdf,.jpg,.jpeg,.png"
                )}

                {renderFileInput(
                  "experienceCertificate",
                  t("experienceCertificate"),
                  ".pdf,.jpg,.jpeg,.png"
                )}

                {renderFileInput(
                  "qualificationCertificate",
                  t("qualificationCertificate"),
                  ".pdf,.jpg,.jpeg,.png"
                )}

                <p className="partner-field-hint partner-full-width">
                  {t("documentHint")}
                </p>
              </div>
            )}

            {currentStep === 4 && (
              <div className="partner-form-grid">
                {renderInput(
                  "serviceArea",
                  t("serviceArea"),
                  t("serviceAreaHint")
                )}

                {renderSelect(
                  "workType",
                  t("workType"),
                  workTypeValues,
                  dictionary.workTypeOptions
                )}

                {renderDayOptions()}

                {renderInput("startTime", t("startTime"), "", "time")}
                {renderInput("endTime", t("endTime"), "", "time")}

                {renderSelect(
                  "emergencyAvailability",
                  t("emergencyAvailability"),
                  emergencyValues,
                  dictionary.emergencyOptions
                )}
              </div>
            )}

            {currentStep === 5 && (
              <div className="partner-form-grid">
                <div className="partner-field">
                  <label className="partner-label" htmlFor="password">
                    {t("password")}
                  </label>

                  <div className="partner-password-wrap">
                    <input
                      id="password"
                      className={inputClass("password")}
                      type={showPassword ? "text" : "password"}
                      value={formData.password}
                      placeholder={t("passwordHint")}
                      onChange={(event) =>
                        updateField("password", event.target.value)
                      }
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.password)}
                    />

                    <button
                      type="button"
                      className="partner-password-toggle"
                      onClick={() => setShowPassword((value) => !value)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>

                  {renderError("password")}
                </div>

                <div className="partner-field">
                  <label
                    className="partner-label"
                    htmlFor="confirmPassword"
                  >
                    {t("confirmPassword")}
                  </label>

                  <div className="partner-password-wrap">
                    <input
                      id="confirmPassword"
                      className={inputClass("confirmPassword")}
                      type={showConfirmPassword ? "text" : "password"}
                      value={formData.confirmPassword}
                      placeholder={t("confirmHint")}
                      onChange={(event) =>
                        updateField("confirmPassword", event.target.value)
                      }
                      autoComplete="new-password"
                      aria-invalid={Boolean(errors.confirmPassword)}
                    />

                    <button
                      type="button"
                      className="partner-password-toggle"
                      onClick={() =>
                        setShowConfirmPassword((value) => !value)
                      }
                      aria-label={
                        showConfirmPassword
                          ? "Hide password"
                          : "Show password"
                      }
                    >
                      {showConfirmPassword ? (
                        <EyeOff size={18} />
                      ) : (
                        <Eye size={18} />
                      )}
                    </button>
                  </div>

                  {renderError("confirmPassword")}
                </div>

                <div className="partner-consent-group partner-full-width">
                  <div className="partner-policy-status">
                    {policyLoading && (
                      <p className="partner-field-hint">
                        Loading the latest legal documents...
                      </p>
                    )}

                    {policyError && (
                      <p className="partner-error" role="alert">
                        {policyError}
                      </p>
                    )}

                    {!policyLoading && policiesReady && (
                      <p className="partner-field-hint">
                        Latest published versions: Terms & Conditions v
                        {termsDocument?.current_version} · Privacy Policy v
                        {privacyDocument?.current_version}
                      </p>
                    )}
                  </div>

                  <div className="partner-policy-consent-row">
                    <input
                      id="professional-terms"
                      type="checkbox"
                      checked={formData.terms}
                      disabled={!policiesReady}
                      onChange={(event) =>
                        handlePolicyCheckbox(
                          "Terms & Conditions",
                          event.target.checked
                        )
                      }
                      aria-invalid={Boolean(errors.terms)}
                    />

                    <label htmlFor="professional-terms">
                      {t("termsStart")}{" "}
                    </label>

                    <button
                      type="button"
                      className="partner-policy-link"
                      disabled={!termsDocument}
                      onClick={() => openPolicy("Terms & Conditions")}
                    >
                      {t("termsLink")}
                    </button>

                    {renderError("terms")}
                  </div>

                  <div className="partner-policy-consent-row">
                    <input
                      id="professional-privacy"
                      type="checkbox"
                      checked={Boolean(
                        formData.terms && legalAcceptance
                      )}
                      disabled={!policiesReady || !formData.terms}
                      onChange={() => openPolicy("Privacy Policy")}
                    />

                    <label htmlFor="professional-privacy">
                      {t("and")}{" "}
                    </label>

                    <button
                      type="button"
                      className="partner-policy-link"
                      disabled={!privacyDocument}
                      onClick={() => openPolicy("Privacy Policy")}
                    >
                      {t("privacyLink")}
                    </button>
                  </div>

                  <p className="partner-field-hint">
                    Open each document and read it before accepting. Both
                    documents must be published by the administrator.
                  </p>

                  {errors.policy && (
                    <p className="partner-error" role="alert">
                      {errors.policy}
                    </p>
                  )}

                  {renderCheckbox(
                    "verificationConsent",
                    t("consent")
                  )}
                </div>

                <div className="partner-security-note partner-full-width">
                  <ShieldCheck size={19} />
                  <span>{t("securityNote")}</span>
                </div>
              </div>
            )}

            <div className="partner-form-footer">
              <div className="partner-footer-security">
                <LockKeyhole size={16} />
                <span>{t("safe")}</span>
              </div>

              <div className="partner-footer-actions">
                {currentStep > 0 && (
                  <button
                    type="button"
                    className="partner-secondary-btn"
                    onClick={goBack}
                  >
                    <ArrowLeft size={17} />
                    {t("back")}
                  </button>
                )}

                {currentStep < 5 ? (
                  <button
                    type="submit"
                    className="partner-primary-btn"
                  >
                    {t("next")}
                    <ArrowRight size={17} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="partner-primary-btn"
                    disabled={policyLoading || !policiesReady || isSubmitting}
                  >
                    {isSubmitting ? "Submitting..." : t("submit")}
                    <Check size={17} />
                  </button>
                )}
              </div>
            </div>
          </form>
        </section>

        <footer className="partner-page-footer">
          <span>{t("help")}</span>
          <a href="mailto:support@oneservice.com">
            <Mail size={15} />
            {t("contact")}
          </a>
        </footer>
      </div>

      {activePolicy && (
        <div
          className="partner-policy-overlay"
          onClick={() => setActivePolicy(null)}
        >
          <section
            className="partner-policy-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="professional-policy-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="partner-policy-header">
              <div>
                <span className="partner-eyebrow">
                  NEED ONE SERVICE · PROFESSIONAL
                </span>

                <h2 id="professional-policy-title">
                  {activePolicy.title}
                </h2>

                <p>
                  Version {activePolicy.current_version}
                  {activePolicy.published_at
                    ? ` · Published ${new Date(
                      activePolicy.published_at
                    ).toLocaleDateString()}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                className="partner-policy-close"
                onClick={() => setActivePolicy(null)}
                aria-label="Close document"
              >
                <X size={20} />
              </button>
            </header>

            <div className="partner-policy-content">
              {activePolicy.content}
            </div>

            <footer className="partner-policy-footer">
              <button
                type="button"
                className="partner-secondary-btn"
                onClick={() => setActivePolicy(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="partner-primary-btn"
                onClick={() => {
                  handlePolicyCheckbox(
                    activePolicy.document_type,
                    true
                  );
                  setActivePolicy(null);
                }}
              >
                <Check size={17} />
                I have read and agree
              </button>
            </footer>
          </section>
        </div>
      )}
    </main>
  );
}
