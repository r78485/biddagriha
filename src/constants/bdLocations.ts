import unionsData from './bdUnions.json';

export type LocationType = 'division' | 'district' | 'upazila' | 'union' | 'post_office' | 'village';

export interface LocationItem {
  id: string;
  name: string;      // English Name
  nameBn: string;    // Bengali Name
  parentId?: string; // ID of parent (Division ID for District, District ID for Upazila, Upazila ID for Union, Union ID for Post Office/Village)
  type?: LocationType;
  postCode?: string;
}

// Complete list of 8 Divisions of Bangladesh
export const defaultDivisions: LocationItem[] = [
  {
    "id": "div_dhaka",
    "name": "Dhaka",
    "nameBn": "ঢাকা",
    "type": "division"
  },
  {
    "id": "div_chittagong",
    "name": "Chattogram",
    "nameBn": "চট্টগ্রাম",
    "type": "division"
  },
  {
    "id": "div_rajshahi",
    "name": "Rajshahi",
    "nameBn": "রাজশাহী",
    "type": "division"
  },
  {
    "id": "div_khulna",
    "name": "Khulna",
    "nameBn": "খুলনা",
    "type": "division"
  },
  {
    "id": "div_barishal",
    "name": "Barishal",
    "nameBn": "বরিশাল",
    "type": "division"
  },
  {
    "id": "div_sylhet",
    "name": "Sylhet",
    "nameBn": "সিলেট",
    "type": "division"
  },
  {
    "id": "div_rangpur",
    "name": "Rangpur",
    "nameBn": "রংপুর",
    "type": "division"
  },
  {
    "id": "div_mymensingh",
    "name": "Mymensingh",
    "nameBn": "ময়মনসিংহ",
    "type": "division"
  }
];

// Complete list of 64 Districts of Bangladesh
export const defaultDistricts: LocationItem[] = [
  {
    "id": "dist_comilla",
    "name": "Comilla",
    "nameBn": "কুমিল্লা",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_feni",
    "name": "Feni",
    "nameBn": "ফেনী",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_brahmanbaria",
    "name": "Brahmanbaria",
    "nameBn": "ব্রাহ্মণবাড়িয়া",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_rangamati",
    "name": "Rangamati",
    "nameBn": "রাঙ্গামাটি",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_noakhali",
    "name": "Noakhali",
    "nameBn": "নোয়াখালী",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_chandpur",
    "name": "Chandpur",
    "nameBn": "চাঁদপুর",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_lakshmipur",
    "name": "Lakshmipur",
    "nameBn": "লক্ষ্মীপুর",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_chittagong",
    "name": "Chattogram",
    "nameBn": "চট্টগ্রাম",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_coxsbazar",
    "name": "Cox's Bazar",
    "nameBn": "কক্সবাজার",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_khagrachhari",
    "name": "Khagrachhari",
    "nameBn": "খাগড়াছড়ি",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_bandarban",
    "name": "Bandarban",
    "nameBn": "বান্দরবান",
    "parentId": "div_chittagong",
    "type": "district"
  },
  {
    "id": "dist_sirajganj",
    "name": "Sirajganj",
    "nameBn": "সিরাজগঞ্জ",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_pabna",
    "name": "Pabna",
    "nameBn": "পাবনা",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_bogra",
    "name": "Bogura",
    "nameBn": "বগুড়া",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_rajshahi",
    "name": "Rajshahi",
    "nameBn": "রাজশাহী",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_natore",
    "name": "Natore",
    "nameBn": "নাটোর",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_joypurhat",
    "name": "Joypurhat",
    "nameBn": "জয়পুরহাট",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_chapainawabganj",
    "name": "Chapainawabganj",
    "nameBn": "চাঁপাইনবাবগঞ্জ",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_naogaon",
    "name": "Naogaon",
    "nameBn": "নওগাঁ",
    "parentId": "div_rajshahi",
    "type": "district"
  },
  {
    "id": "dist_jessore",
    "name": "Jashore",
    "nameBn": "যশোর",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_satkhira",
    "name": "Satkhira",
    "nameBn": "সাতক্ষীরা",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_meherpur",
    "name": "Meherpur",
    "nameBn": "মেহেরপুর",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_narail",
    "name": "Narail",
    "nameBn": "নড়াইল",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_chuadanga",
    "name": "Chuadanga",
    "nameBn": "চুয়াডাঙ্গা",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_kushtia",
    "name": "Kushtia",
    "nameBn": "কুষ্টিয়া",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_magura",
    "name": "Magura",
    "nameBn": "মাগুরা",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_khulna",
    "name": "Khulna",
    "nameBn": "খুলনা",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_bagerhat",
    "name": "Bagerhat",
    "nameBn": "বাগেরহাট",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_jhenaidah",
    "name": "Jhenaidah",
    "nameBn": "ঝিনাইদহ",
    "parentId": "div_khulna",
    "type": "district"
  },
  {
    "id": "dist_jhalokati",
    "name": "Jhalakathi",
    "nameBn": "ঝালকাঠি",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_patuakhali",
    "name": "Patuakhali",
    "nameBn": "পটুয়াখালী",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_pirojpur",
    "name": "Pirojpur",
    "nameBn": "পিরোজপুর",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_barishal",
    "name": "Barisal",
    "nameBn": "বরিশাল",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_bhola",
    "name": "Bhola",
    "nameBn": "ভোলা",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_barguna",
    "name": "Barguna",
    "nameBn": "বরগুনা",
    "parentId": "div_barishal",
    "type": "district"
  },
  {
    "id": "dist_sylhet",
    "name": "Sylhet",
    "nameBn": "সিলেট",
    "parentId": "div_sylhet",
    "type": "district"
  },
  {
    "id": "dist_moulvibazar",
    "name": "Moulvibazar",
    "nameBn": "মৌলভীবাজার",
    "parentId": "div_sylhet",
    "type": "district"
  },
  {
    "id": "dist_habiganj",
    "name": "Habiganj",
    "nameBn": "হবিগঞ্জ",
    "parentId": "div_sylhet",
    "type": "district"
  },
  {
    "id": "dist_sunamganj",
    "name": "Sunamganj",
    "nameBn": "সুনামগঞ্জ",
    "parentId": "div_sylhet",
    "type": "district"
  },
  {
    "id": "dist_narsingdi",
    "name": "Narsingdi",
    "nameBn": "নরসিংদী",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_gazipur",
    "name": "Gazipur",
    "nameBn": "গাজীপুর",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_shariatpur",
    "name": "Shariatpur",
    "nameBn": "শরীয়তপুর",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_narayanganj",
    "name": "Narayanganj",
    "nameBn": "নারায়ণগঞ্জ",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_tangail",
    "name": "Tangail",
    "nameBn": "টাঙ্গাইল",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_kishoreganj",
    "name": "Kishoreganj",
    "nameBn": "কিশোরগঞ্জ",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_manikganj",
    "name": "Manikganj",
    "nameBn": "মানিকগঞ্জ",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_dhaka",
    "name": "Dhaka",
    "nameBn": "ঢাকা",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_munshiganj",
    "name": "Munshiganj",
    "nameBn": "মুন্সিগঞ্জ",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_rajbari",
    "name": "Rajbari",
    "nameBn": "রাজবাড়ী",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_madaripur",
    "name": "Madaripur",
    "nameBn": "মাদারীপুর",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_gopalganj",
    "name": "Gopalganj",
    "nameBn": "গোপালগঞ্জ",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_faridpur",
    "name": "Faridpur",
    "nameBn": "ফরিদপুর",
    "parentId": "div_dhaka",
    "type": "district"
  },
  {
    "id": "dist_panchagarh",
    "name": "Panchagarh",
    "nameBn": "পঞ্চগড়",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_dinajpur",
    "name": "Dinajpur",
    "nameBn": "দিনাজপুর",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_lalmonirhat",
    "name": "Lalmonirhat",
    "nameBn": "লালমনিরহাট",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_nilphamari",
    "name": "Nilphamari",
    "nameBn": "নীলফামারী",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_gaibandha",
    "name": "Gaibandha",
    "nameBn": "গাইবান্ধা",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_thakurgaon",
    "name": "Thakurgaon",
    "nameBn": "ঠাকুরগাঁও",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_rangpur",
    "name": "Rangpur",
    "nameBn": "রংপুর",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_kurigram",
    "name": "Kurigram",
    "nameBn": "কুড়িগ্রাম",
    "parentId": "div_rangpur",
    "type": "district"
  },
  {
    "id": "dist_sherpur",
    "name": "Sherpur",
    "nameBn": "শেরপুর",
    "parentId": "div_mymensingh",
    "type": "district"
  },
  {
    "id": "dist_mymensingh",
    "name": "Mymensingh",
    "nameBn": "ময়মনসিংহ",
    "parentId": "div_mymensingh",
    "type": "district"
  },
  {
    "id": "dist_jamalpur",
    "name": "Jamalpur",
    "nameBn": "জামালপুর",
    "parentId": "div_mymensingh",
    "type": "district"
  },
  {
    "id": "dist_netrokona",
    "name": "Netrokona",
    "nameBn": "নেত্রকোণা",
    "parentId": "div_mymensingh",
    "type": "district"
  }
];

// Complete list of 494 Upazilas of Bangladesh
export const defaultUpazilas: LocationItem[] = [
  {
    "id": "upz_debidwar",
    "name": "Debidwar",
    "nameBn": "দেবিদ্বার",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_barura",
    "name": "Barura",
    "nameBn": "বরুড়া",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_brahmanpara",
    "name": "Brahmanpara",
    "nameBn": "ব্রাহ্মণপাড়া",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_chandina",
    "name": "Chandina",
    "nameBn": "চান্দিনা",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_chauddagram",
    "name": "Chauddagram",
    "nameBn": "চৌদ্দগ্রাম",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_daudkandi",
    "name": "Daudkandi",
    "nameBn": "দাউদকান্দি",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_homna",
    "name": "Homna",
    "nameBn": "হোমনা",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_laksam",
    "name": "Laksam",
    "nameBn": "লাকসাম",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_muradnagar",
    "name": "Muradnagar",
    "nameBn": "মুরাদনগর",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_nangalkot",
    "name": "Nangalkot",
    "nameBn": "নাঙ্গলকোট",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_comilla_sadar",
    "name": "Comilla Sadar",
    "nameBn": "কুমিল্লা সদর",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_meghna",
    "name": "Meghna",
    "nameBn": "মেঘনা",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_monohargonj",
    "name": "Monohargonj",
    "nameBn": "মনোহরগঞ্জ",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_sadar_south",
    "name": "Sadarsouth",
    "nameBn": "সদর দক্ষিণ",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_titas",
    "name": "Titas",
    "nameBn": "তিতাস",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_burichang",
    "name": "Burichang",
    "nameBn": "বুড়িচং",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_lalmai",
    "name": "Lalmai",
    "nameBn": "লালমাই",
    "parentId": "dist_comilla",
    "type": "upazila"
  },
  {
    "id": "upz_chhagalnaiya",
    "name": "Chhagalnaiya",
    "nameBn": "ছাগলনাইয়া",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_feni_sadar",
    "name": "Feni Sadar",
    "nameBn": "ফেনী সদর",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_sonagazi",
    "name": "Sonagazi",
    "nameBn": "সোনাগাজী",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_fulgazi",
    "name": "Fulgazi",
    "nameBn": "ফুলগাজী",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_parshuram",
    "name": "Parshuram",
    "nameBn": "পরশুরাম",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_daganbhuiyan",
    "name": "Daganbhuiyan",
    "nameBn": "দাগনভূঞা",
    "parentId": "dist_feni",
    "type": "upazila"
  },
  {
    "id": "upz_brahmanbaria_sadar",
    "name": "Brahmanbaria Sadar",
    "nameBn": "ব্রাহ্মণবাড়িয়া সদর",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_kasba",
    "name": "Kasba",
    "nameBn": "কসবা",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_nasirnagar",
    "name": "Nasirnagar",
    "nameBn": "নাসিরনগর",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_sarail",
    "name": "Sarail",
    "nameBn": "সরাইল",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_ashuganj",
    "name": "Ashuganj",
    "nameBn": "আশুগঞ্জ",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_akhaura",
    "name": "Akhaura",
    "nameBn": "আখাউড়া",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_nabinagar",
    "name": "Nabinagar",
    "nameBn": "নবীনগর",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_bancharampur",
    "name": "Bancharampur",
    "nameBn": "বাঞ্ছারামপুর",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_bijoynagar",
    "name": "Bijoynagar",
    "nameBn": "বিজয়নগর",
    "parentId": "dist_brahmanbaria",
    "type": "upazila"
  },
  {
    "id": "upz_rangamati_sadar",
    "name": "Rangamati Sadar",
    "nameBn": "রাঙ্গামাটি সদর",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_kaptai",
    "name": "Kaptai",
    "nameBn": "কাপ্তাই",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_kawkhali",
    "name": "Kawkhali",
    "nameBn": "কাউখালী",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_baghaichari",
    "name": "Baghaichari",
    "nameBn": "বাঘাইছড়ি",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_barkal",
    "name": "Barkal",
    "nameBn": "বরকল",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_langadu",
    "name": "Langadu",
    "nameBn": "লংগদু",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_rajasthali",
    "name": "Rajasthali",
    "nameBn": "রাজস্থলী",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_belaichari",
    "name": "Belaichari",
    "nameBn": "বিলাইছড়ি",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_juraichari",
    "name": "Juraichari",
    "nameBn": "জুরাছড়ি",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_naniarchar",
    "name": "Naniarchar",
    "nameBn": "নানিয়ারচর",
    "parentId": "dist_rangamati",
    "type": "upazila"
  },
  {
    "id": "upz_noakhali_sadar",
    "name": "Noakhali Sadar",
    "nameBn": "নোয়াখালী সদর",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_companiganj",
    "name": "Companiganj",
    "nameBn": "কোম্পানীগঞ্জ",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_begumganj",
    "name": "Begumganj",
    "nameBn": "বেগমগঞ্জ",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_hatia",
    "name": "Hatia",
    "nameBn": "হাতিয়া",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_subarnachar",
    "name": "Subarnachar",
    "nameBn": "সুবর্ণচর",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_kabirhat",
    "name": "Kabirhat",
    "nameBn": "কবিরহাট",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_senbug",
    "name": "Senbug",
    "nameBn": "সেনবাগ",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_chatkhil",
    "name": "Chatkhil",
    "nameBn": "চাটখিল",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_sonaimori",
    "name": "Sonaimori",
    "nameBn": "সোনাইমুড়ী",
    "parentId": "dist_noakhali",
    "type": "upazila"
  },
  {
    "id": "upz_haimchar",
    "name": "Haimchar",
    "nameBn": "হাইমচর",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_kachua",
    "name": "Kachua",
    "nameBn": "কচুয়া",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_shahrasti",
    "name": "Shahrasti",
    "nameBn": "শাহরাস্তি",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_chandpur_sadar",
    "name": "Chandpur Sadar",
    "nameBn": "চাঁদপুর সদর",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_matlab_south",
    "name": "Matlab South",
    "nameBn": "মতলব দক্ষিণ",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_hajiganj",
    "name": "Hajiganj",
    "nameBn": "হাজীগঞ্জ",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_matlab_north",
    "name": "Matlab North",
    "nameBn": "মতলব উত্তর",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_faridgonj",
    "name": "Faridgonj",
    "nameBn": "ফরিদগঞ্জ",
    "parentId": "dist_chandpur",
    "type": "upazila"
  },
  {
    "id": "upz_lakshmipur_sadar",
    "name": "Lakshmipur Sadar",
    "nameBn": "লক্ষ্মীপুর সদর",
    "parentId": "dist_lakshmipur",
    "type": "upazila"
  },
  {
    "id": "upz_kamalnagar",
    "name": "Kamalnagar",
    "nameBn": "কমলনগর",
    "parentId": "dist_lakshmipur",
    "type": "upazila"
  },
  {
    "id": "upz_raipur",
    "name": "Raipur",
    "nameBn": "রায়পুর",
    "parentId": "dist_lakshmipur",
    "type": "upazila"
  },
  {
    "id": "upz_ramgati",
    "name": "Ramgati",
    "nameBn": "রামগতি",
    "parentId": "dist_lakshmipur",
    "type": "upazila"
  },
  {
    "id": "upz_ramganj",
    "name": "Ramganj",
    "nameBn": "রামগঞ্জ",
    "parentId": "dist_lakshmipur",
    "type": "upazila"
  },
  {
    "id": "upz_rangunia",
    "name": "Rangunia",
    "nameBn": "রাঙ্গুনিয়া",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_sitakunda",
    "name": "Sitakunda",
    "nameBn": "সীতাকুন্ড",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_mirsharai",
    "name": "Mirsharai",
    "nameBn": "মীরসরাই",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_patiya",
    "name": "Patiya",
    "nameBn": "পটিয়া",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_sandwip",
    "name": "Sandwip",
    "nameBn": "সন্দ্বীপ",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_banshkhali",
    "name": "Banshkhali",
    "nameBn": "বাঁশখালী",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_boalkhali",
    "name": "Boalkhali",
    "nameBn": "বোয়ালখালী",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_anwara",
    "name": "Anwara",
    "nameBn": "আনোয়ারা",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_chandanaish",
    "name": "Chandanaish",
    "nameBn": "চন্দনাইশ",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_satkania",
    "name": "Satkania",
    "nameBn": "সাতকানিয়া",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_lohagara",
    "name": "Lohagara",
    "nameBn": "লোহাগাড়া",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_hathazari",
    "name": "Hathazari",
    "nameBn": "হাটহাজারী",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_fatikchhari",
    "name": "Fatikchhari",
    "nameBn": "ফটিকছড়ি",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_raozan",
    "name": "Raozan",
    "nameBn": "রাউজান",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_karnafuli",
    "name": "Karnafuli",
    "nameBn": "কর্ণফুলী",
    "parentId": "dist_chittagong",
    "type": "upazila"
  },
  {
    "id": "upz_coxsbazar_sadar",
    "name": "Coxsbazar Sadar",
    "nameBn": "কক্সবাজার সদর",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_chakaria",
    "name": "Chakaria",
    "nameBn": "চকরিয়া",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_kutubdia",
    "name": "Kutubdia",
    "nameBn": "কুতুবদিয়া",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_ukhiya",
    "name": "Ukhiya",
    "nameBn": "উখিয়া",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_moheshkhali",
    "name": "Moheshkhali",
    "nameBn": "মহেশখালী",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_pekua",
    "name": "Pekua",
    "nameBn": "পেকুয়া",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_ramu",
    "name": "Ramu",
    "nameBn": "রামু",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_teknaf",
    "name": "Teknaf",
    "nameBn": "টেকনাফ",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_khagrachhari_sadar",
    "name": "Khagrachhari Sadar",
    "nameBn": "খাগড়াছড়ি সদর",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_dighinala",
    "name": "Dighinala",
    "nameBn": "দিঘীনালা",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_panchari",
    "name": "Panchari",
    "nameBn": "পানছড়ি",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_laxmichhari",
    "name": "Laxmichhari",
    "nameBn": "লক্ষীছড়ি",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_mohalchari",
    "name": "Mohalchari",
    "nameBn": "মহালছড়ি",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_manikchari",
    "name": "Manikchari",
    "nameBn": "মানিকছড়ি",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_ramgarh",
    "name": "Ramgarh",
    "nameBn": "রামগড়",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_matiranga",
    "name": "Matiranga",
    "nameBn": "মাটিরাঙ্গা",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_guimara",
    "name": "Guimara",
    "nameBn": "গুইমারা",
    "parentId": "dist_khagrachhari",
    "type": "upazila"
  },
  {
    "id": "upz_bandarban_sadar",
    "name": "Bandarban Sadar",
    "nameBn": "বান্দরবান সদর",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_alikadam",
    "name": "Alikadam",
    "nameBn": "আলীকদম",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_naikhongchhari",
    "name": "Naikhongchhari",
    "nameBn": "নাইক্ষ্যংছড়ি",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_rowangchhari",
    "name": "Rowangchhari",
    "nameBn": "রোয়াংছড়ি",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_lama",
    "name": "Lama",
    "nameBn": "লামা",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_ruma",
    "name": "Ruma",
    "nameBn": "রুমা",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_thanchi",
    "name": "Thanchi",
    "nameBn": "থানচি",
    "parentId": "dist_bandarban",
    "type": "upazila"
  },
  {
    "id": "upz_belkuchi",
    "name": "Belkuchi",
    "nameBn": "বেলকুচি",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_chauhali",
    "name": "Chauhali",
    "nameBn": "চৌহালি",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_kamarkhand",
    "name": "Kamarkhand",
    "nameBn": "কামারখন্দ",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_kazipur",
    "name": "Kazipur",
    "nameBn": "কাজীপুর",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_raigonj",
    "name": "Raigonj",
    "nameBn": "রায়গঞ্জ",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_shahjadpur",
    "name": "Shahjadpur",
    "nameBn": "শাহজাদপুর",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_sirajganj_sadar",
    "name": "Sirajganj Sadar",
    "nameBn": "সিরাজগঞ্জ সদর",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_tarash",
    "name": "Tarash",
    "nameBn": "তাড়াশ",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_ullapara",
    "name": "Ullapara",
    "nameBn": "উল্লাপাড়া",
    "parentId": "dist_sirajganj",
    "type": "upazila"
  },
  {
    "id": "upz_sujanagar",
    "name": "Sujanagar",
    "nameBn": "সুজানগর",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_ishurdi",
    "name": "Ishurdi",
    "nameBn": "ঈশ্বরদী",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_bhangura",
    "name": "Bhangura",
    "nameBn": "ভাঙ্গুড়া",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_pabna_sadar",
    "name": "Pabna Sadar",
    "nameBn": "পাবনা সদর",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_bera",
    "name": "Bera",
    "nameBn": "বেড়া",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_atghoria",
    "name": "Atghoria",
    "nameBn": "আটঘরিয়া",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_chatmohar",
    "name": "Chatmohar",
    "nameBn": "চাটমোহর",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_santhia",
    "name": "Santhia",
    "nameBn": "সাঁথিয়া",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_faridpur",
    "name": "Faridpur",
    "nameBn": "ফরিদপুর",
    "parentId": "dist_pabna",
    "type": "upazila"
  },
  {
    "id": "upz_kahaloo",
    "name": "Kahaloo",
    "nameBn": "কাহালু",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_bogra_sadar",
    "name": "Bogra Sadar",
    "nameBn": "বগুড়া সদর",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_shariakandi",
    "name": "Shariakandi",
    "nameBn": "সারিয়াকান্দি",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_shajahanpur",
    "name": "Shajahanpur",
    "nameBn": "শাজাহানপুর",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_dupchanchia",
    "name": "Dupchanchia",
    "nameBn": "দুপচাচিঁয়া",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_adamdighi",
    "name": "Adamdighi",
    "nameBn": "আদমদিঘি",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_nondigram",
    "name": "Nondigram",
    "nameBn": "নন্দিগ্রাম",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_sonatala",
    "name": "Sonatala",
    "nameBn": "সোনাতলা",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_dhunot",
    "name": "Dhunot",
    "nameBn": "ধুনট",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_gabtali",
    "name": "Gabtali",
    "nameBn": "গাবতলী",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_sherpur",
    "name": "Sherpur",
    "nameBn": "শেরপুর",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_shibganj",
    "name": "Shibganj",
    "nameBn": "শিবগঞ্জ",
    "parentId": "dist_bogra",
    "type": "upazila"
  },
  {
    "id": "upz_paba",
    "name": "Paba",
    "nameBn": "পবা",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_durgapur",
    "name": "Durgapur",
    "nameBn": "দুর্গাপুর",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_mohonpur",
    "name": "Mohonpur",
    "nameBn": "মোহনপুর",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_charghat",
    "name": "Charghat",
    "nameBn": "চারঘাট",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_puthia",
    "name": "Puthia",
    "nameBn": "পুঠিয়া",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_bagha",
    "name": "Bagha",
    "nameBn": "বাঘা",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_godagari",
    "name": "Godagari",
    "nameBn": "গোদাগাড়ী",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_tanore",
    "name": "Tanore",
    "nameBn": "তানোর",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_bagmara",
    "name": "Bagmara",
    "nameBn": "বাগমারা",
    "parentId": "dist_rajshahi",
    "type": "upazila"
  },
  {
    "id": "upz_natore_sadar",
    "name": "Natore Sadar",
    "nameBn": "নাটোর সদর",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_singra",
    "name": "Singra",
    "nameBn": "সিংড়া",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_baraigram",
    "name": "Baraigram",
    "nameBn": "বড়াইগ্রাম",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_bagatipara",
    "name": "Bagatipara",
    "nameBn": "বাগাতিপাড়া",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_lalpur",
    "name": "Lalpur",
    "nameBn": "লালপুর",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_gurudaspur",
    "name": "Gurudaspur",
    "nameBn": "গুরুদাসপুর",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_naldanga",
    "name": "Naldanga",
    "nameBn": "নলডাঙ্গা",
    "parentId": "dist_natore",
    "type": "upazila"
  },
  {
    "id": "upz_akkelpur",
    "name": "Akkelpur",
    "nameBn": "আক্কেলপুর",
    "parentId": "dist_joypurhat",
    "type": "upazila"
  },
  {
    "id": "upz_kalai",
    "name": "Kalai",
    "nameBn": "কালাই",
    "parentId": "dist_joypurhat",
    "type": "upazila"
  },
  {
    "id": "upz_khetlal",
    "name": "Khetlal",
    "nameBn": "ক্ষেতলাল",
    "parentId": "dist_joypurhat",
    "type": "upazila"
  },
  {
    "id": "upz_panchbibi",
    "name": "Panchbibi",
    "nameBn": "পাঁচবিবি",
    "parentId": "dist_joypurhat",
    "type": "upazila"
  },
  {
    "id": "upz_joypurhat_sadar",
    "name": "Joypurhat Sadar",
    "nameBn": "জয়পুরহাট সদর",
    "parentId": "dist_joypurhat",
    "type": "upazila"
  },
  {
    "id": "upz_chapainawabganj_sadar",
    "name": "Chapainawabganj Sadar",
    "nameBn": "চাঁপাইনবাবগঞ্জ সদর",
    "parentId": "dist_chapainawabganj",
    "type": "upazila"
  },
  {
    "id": "upz_gomostapur",
    "name": "Gomostapur",
    "nameBn": "গোমস্তাপুর",
    "parentId": "dist_chapainawabganj",
    "type": "upazila"
  },
  {
    "id": "upz_nachol",
    "name": "Nachol",
    "nameBn": "নাচোল",
    "parentId": "dist_chapainawabganj",
    "type": "upazila"
  },
  {
    "id": "upz_bholahat",
    "name": "Bholahat",
    "nameBn": "ভোলাহাট",
    "parentId": "dist_chapainawabganj",
    "type": "upazila"
  },
  {
    "id": "upz_shibganj_chapainawabganj",
    "name": "Shibganj",
    "nameBn": "শিবগঞ্জ",
    "parentId": "dist_chapainawabganj",
    "type": "upazila"
  },
  {
    "id": "upz_mohadevpur",
    "name": "Mohadevpur",
    "nameBn": "মহাদেবপুর",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_badalgachi",
    "name": "Badalgachi",
    "nameBn": "বদলগাছী",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_patnitala",
    "name": "Patnitala",
    "nameBn": "পত্নিতলা",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_dhamoirhat",
    "name": "Dhamoirhat",
    "nameBn": "ধামইরহাট",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_niamatpur",
    "name": "Niamatpur",
    "nameBn": "নিয়ামতপুর",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_manda",
    "name": "Manda",
    "nameBn": "মান্দা",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_atrai",
    "name": "Atrai",
    "nameBn": "আত্রাই",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_raninagar",
    "name": "Raninagar",
    "nameBn": "রাণীনগর",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_naogaon_sadar",
    "name": "Naogaon Sadar",
    "nameBn": "নওগাঁ সদর",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_porsha",
    "name": "Porsha",
    "nameBn": "পোরশা",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_sapahar",
    "name": "Sapahar",
    "nameBn": "সাপাহার",
    "parentId": "dist_naogaon",
    "type": "upazila"
  },
  {
    "id": "upz_manirampur",
    "name": "Manirampur",
    "nameBn": "মণিরামপুর",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_abhaynagar",
    "name": "Abhaynagar",
    "nameBn": "অভয়নগর",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_bagherpara",
    "name": "Bagherpara",
    "nameBn": "বাঘারপাড়া",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_chougachha",
    "name": "Chougachha",
    "nameBn": "চৌগাছা",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_jhikargacha",
    "name": "Jhikargacha",
    "nameBn": "ঝিকরগাছা",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_keshabpur",
    "name": "Keshabpur",
    "nameBn": "কেশবপুর",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_jessore_sadar",
    "name": "Jessore Sadar",
    "nameBn": "যশোর সদর",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_sharsha",
    "name": "Sharsha",
    "nameBn": "শার্শা",
    "parentId": "dist_jessore",
    "type": "upazila"
  },
  {
    "id": "upz_assasuni",
    "name": "Assasuni",
    "nameBn": "আশাশুনি",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_debhata",
    "name": "Debhata",
    "nameBn": "দেবহাটা",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_kalaroa",
    "name": "Kalaroa",
    "nameBn": "কলারোয়া",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_satkhira_sadar",
    "name": "Satkhira Sadar",
    "nameBn": "সাতক্ষীরা সদর",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_shyamnagar",
    "name": "Shyamnagar",
    "nameBn": "শ্যামনগর",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_tala",
    "name": "Tala",
    "nameBn": "তালা",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_kaliganj",
    "name": "Kaliganj",
    "nameBn": "কালিগঞ্জ",
    "parentId": "dist_satkhira",
    "type": "upazila"
  },
  {
    "id": "upz_mujibnagar",
    "name": "Mujibnagar",
    "nameBn": "মুজিবনগর",
    "parentId": "dist_meherpur",
    "type": "upazila"
  },
  {
    "id": "upz_meherpur_sadar",
    "name": "Meherpur Sadar",
    "nameBn": "মেহেরপুর সদর",
    "parentId": "dist_meherpur",
    "type": "upazila"
  },
  {
    "id": "upz_gangni",
    "name": "Gangni",
    "nameBn": "গাংনী",
    "parentId": "dist_meherpur",
    "type": "upazila"
  },
  {
    "id": "upz_narail_sadar",
    "name": "Narail Sadar",
    "nameBn": "নড়াইল সদর",
    "parentId": "dist_narail",
    "type": "upazila"
  },
  {
    "id": "upz_lohagara_narail",
    "name": "Lohagara",
    "nameBn": "লোহাগড়া",
    "parentId": "dist_narail",
    "type": "upazila"
  },
  {
    "id": "upz_kalia",
    "name": "Kalia",
    "nameBn": "কালিয়া",
    "parentId": "dist_narail",
    "type": "upazila"
  },
  {
    "id": "upz_chuadanga_sadar",
    "name": "Chuadanga Sadar",
    "nameBn": "চুয়াডাঙ্গা সদর",
    "parentId": "dist_chuadanga",
    "type": "upazila"
  },
  {
    "id": "upz_alamdanga",
    "name": "Alamdanga",
    "nameBn": "আলমডাঙ্গা",
    "parentId": "dist_chuadanga",
    "type": "upazila"
  },
  {
    "id": "upz_damurhuda",
    "name": "Damurhuda",
    "nameBn": "দামুড়হুদা",
    "parentId": "dist_chuadanga",
    "type": "upazila"
  },
  {
    "id": "upz_jibannagar",
    "name": "Jibannagar",
    "nameBn": "জীবননগর",
    "parentId": "dist_chuadanga",
    "type": "upazila"
  },
  {
    "id": "upz_kushtia_sadar",
    "name": "Kushtia Sadar",
    "nameBn": "কুষ্টিয়া সদর",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_kumarkhali",
    "name": "Kumarkhali",
    "nameBn": "কুমারখালী",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_khoksa",
    "name": "Khoksa",
    "nameBn": "খোকসা",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_mirpur",
    "name": "Mirpur",
    "nameBn": "মিরপুর",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_daulatpur",
    "name": "Daulatpur",
    "nameBn": "দৌলতপুর",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_bheramara",
    "name": "Bheramara",
    "nameBn": "ভেড়ামারা",
    "parentId": "dist_kushtia",
    "type": "upazila"
  },
  {
    "id": "upz_shalikha",
    "name": "Shalikha",
    "nameBn": "শালিখা",
    "parentId": "dist_magura",
    "type": "upazila"
  },
  {
    "id": "upz_sreepur",
    "name": "Sreepur",
    "nameBn": "শ্রীপুর",
    "parentId": "dist_magura",
    "type": "upazila"
  },
  {
    "id": "upz_magura_sadar",
    "name": "Magura Sadar",
    "nameBn": "মাগুরা সদর",
    "parentId": "dist_magura",
    "type": "upazila"
  },
  {
    "id": "upz_mohammadpur",
    "name": "Mohammadpur",
    "nameBn": "মহম্মদপুর",
    "parentId": "dist_magura",
    "type": "upazila"
  },
  {
    "id": "upz_paikgasa",
    "name": "Paikgasa",
    "nameBn": "পাইকগাছা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_fultola",
    "name": "Fultola",
    "nameBn": "ফুলতলা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_digholia",
    "name": "Digholia",
    "nameBn": "দিঘলিয়া",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_rupsha",
    "name": "Rupsha",
    "nameBn": "রূপসা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_terokhada",
    "name": "Terokhada",
    "nameBn": "তেরখাদা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_dumuria",
    "name": "Dumuria",
    "nameBn": "ডুমুরিয়া",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_botiaghata",
    "name": "Botiaghata",
    "nameBn": "বটিয়াঘাটা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_dakop",
    "name": "Dakop",
    "nameBn": "দাকোপ",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_koyra",
    "name": "Koyra",
    "nameBn": "কয়রা",
    "parentId": "dist_khulna",
    "type": "upazila"
  },
  {
    "id": "upz_fakirhat",
    "name": "Fakirhat",
    "nameBn": "ফকিরহাট",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_bagerhat_sadar",
    "name": "Bagerhat Sadar",
    "nameBn": "বাগেরহাট সদর",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_mollahat",
    "name": "Mollahat",
    "nameBn": "মোল্লাহাট",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_sarankhola",
    "name": "Sarankhola",
    "nameBn": "শরণখোলা",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_rampal",
    "name": "Rampal",
    "nameBn": "রামপাল",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_morrelganj",
    "name": "Morrelganj",
    "nameBn": "মোড়েলগঞ্জ",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_kachua_bagerhat",
    "name": "Kachua",
    "nameBn": "কচুয়া",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_mongla",
    "name": "Mongla",
    "nameBn": "মোংলা",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_chitalmari",
    "name": "Chitalmari",
    "nameBn": "চিতলমারী",
    "parentId": "dist_bagerhat",
    "type": "upazila"
  },
  {
    "id": "upz_jhenaidah_sadar",
    "name": "Jhenaidah Sadar",
    "nameBn": "ঝিনাইদহ সদর",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_shailkupa",
    "name": "Shailkupa",
    "nameBn": "শৈলকুপা",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_harinakundu",
    "name": "Harinakundu",
    "nameBn": "হরিণাকুন্ডু",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_kaliganj_jhenaidah",
    "name": "Kaliganj",
    "nameBn": "কালীগঞ্জ",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_kotchandpur",
    "name": "Kotchandpur",
    "nameBn": "কোটচাঁদপুর",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_moheshpur",
    "name": "Moheshpur",
    "nameBn": "মহেশপুর",
    "parentId": "dist_jhenaidah",
    "type": "upazila"
  },
  {
    "id": "upz_jhalakathi_sadar",
    "name": "Jhalakathi Sadar",
    "nameBn": "ঝালকাঠি সদর",
    "parentId": "dist_jhalokati",
    "type": "upazila"
  },
  {
    "id": "upz_kathalia",
    "name": "Kathalia",
    "nameBn": "কাঠালিয়া",
    "parentId": "dist_jhalokati",
    "type": "upazila"
  },
  {
    "id": "upz_nalchity",
    "name": "Nalchity",
    "nameBn": "নলছিটি",
    "parentId": "dist_jhalokati",
    "type": "upazila"
  },
  {
    "id": "upz_rajapur",
    "name": "Rajapur",
    "nameBn": "রাজাপুর",
    "parentId": "dist_jhalokati",
    "type": "upazila"
  },
  {
    "id": "upz_bauphal",
    "name": "Bauphal",
    "nameBn": "বাউফল",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_patuakhali_sadar",
    "name": "Patuakhali Sadar",
    "nameBn": "পটুয়াখালী সদর",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_dumki",
    "name": "Dumki",
    "nameBn": "দুমকি",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_dashmina",
    "name": "Dashmina",
    "nameBn": "দশমিনা",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_kalapara",
    "name": "Kalapara",
    "nameBn": "কলাপাড়া",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_mirzaganj",
    "name": "Mirzaganj",
    "nameBn": "মির্জাগঞ্জ",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_galachipa",
    "name": "Galachipa",
    "nameBn": "গলাচিপা",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_rangabali",
    "name": "Rangabali",
    "nameBn": "রাঙ্গাবালী",
    "parentId": "dist_patuakhali",
    "type": "upazila"
  },
  {
    "id": "upz_pirojpur_sadar",
    "name": "Pirojpur Sadar",
    "nameBn": "পিরোজপুর সদর",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_nazirpur",
    "name": "Nazirpur",
    "nameBn": "নাজিরপুর",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_kawkhali_pirojpur",
    "name": "Kawkhali",
    "nameBn": "কাউখালী",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_zianagar",
    "name": "Zianagar",
    "nameBn": "জিয়ানগর",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_bhandaria",
    "name": "Bhandaria",
    "nameBn": "ভান্ডারিয়া",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_mathbaria",
    "name": "Mathbaria",
    "nameBn": "মঠবাড়ীয়া",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_nesarabad",
    "name": "Nesarabad",
    "nameBn": "নেছারাবাদ",
    "parentId": "dist_pirojpur",
    "type": "upazila"
  },
  {
    "id": "upz_barisal_sadar",
    "name": "Barisal Sadar",
    "nameBn": "বরিশাল সদর",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_bakerganj",
    "name": "Bakerganj",
    "nameBn": "বাকেরগঞ্জ",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_babuganj",
    "name": "Babuganj",
    "nameBn": "বাবুগঞ্জ",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_wazirpur",
    "name": "Wazirpur",
    "nameBn": "উজিরপুর",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_banaripara",
    "name": "Banaripara",
    "nameBn": "বানারীপাড়া",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_gournadi",
    "name": "Gournadi",
    "nameBn": "গৌরনদী",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_agailjhara",
    "name": "Agailjhara",
    "nameBn": "আগৈলঝাড়া",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_mehendiganj",
    "name": "Mehendiganj",
    "nameBn": "মেহেন্দিগঞ্জ",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_muladi",
    "name": "Muladi",
    "nameBn": "মুলাদী",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_hizla",
    "name": "Hizla",
    "nameBn": "হিজলা",
    "parentId": "dist_barishal",
    "type": "upazila"
  },
  {
    "id": "upz_bhola_sadar",
    "name": "Bhola Sadar",
    "nameBn": "ভোলা সদর",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_borhan_sddin",
    "name": "Borhan Sddin",
    "nameBn": "বোরহান উদ্দিন",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_charfesson",
    "name": "Charfesson",
    "nameBn": "চরফ্যাশন",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_doulatkhan",
    "name": "Doulatkhan",
    "nameBn": "দৌলতখান",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_monpura",
    "name": "Monpura",
    "nameBn": "মনপুরা",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_tazumuddin",
    "name": "Tazumuddin",
    "nameBn": "তজুমদ্দিন",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_lalmohan",
    "name": "Lalmohan",
    "nameBn": "লালমোহন",
    "parentId": "dist_bhola",
    "type": "upazila"
  },
  {
    "id": "upz_amtali",
    "name": "Amtali",
    "nameBn": "আমতলী",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_barguna_sadar",
    "name": "Barguna Sadar",
    "nameBn": "বরগুনা সদর",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_betagi",
    "name": "Betagi",
    "nameBn": "বেতাগী",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_bamna",
    "name": "Bamna",
    "nameBn": "বামনা",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_pathorghata",
    "name": "Pathorghata",
    "nameBn": "পাথরঘাটা",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_taltali",
    "name": "Taltali",
    "nameBn": "তালতলি",
    "parentId": "dist_barguna",
    "type": "upazila"
  },
  {
    "id": "upz_balaganj",
    "name": "Balaganj",
    "nameBn": "বালাগঞ্জ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_beanibazar",
    "name": "Beanibazar",
    "nameBn": "বিয়ানীবাজার",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_bishwanath",
    "name": "Bishwanath",
    "nameBn": "বিশ্বনাথ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_companiganj_sylhet",
    "name": "Companiganj",
    "nameBn": "কোম্পানীগঞ্জ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_fenchuganj",
    "name": "Fenchuganj",
    "nameBn": "ফেঞ্চুগঞ্জ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_golapganj",
    "name": "Golapganj",
    "nameBn": "গোলাপগঞ্জ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_gowainghat",
    "name": "Gowainghat",
    "nameBn": "গোয়াইনঘাট",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_jaintiapur",
    "name": "Jaintiapur",
    "nameBn": "জৈন্তাপুর",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_kanaighat",
    "name": "Kanaighat",
    "nameBn": "কানাইঘাট",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_sylhet_sadar",
    "name": "Sylhet Sadar",
    "nameBn": "সিলেট সদর",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_zakiganj",
    "name": "Zakiganj",
    "nameBn": "জকিগঞ্জ",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_dakshinsurma",
    "name": "Dakshinsurma",
    "nameBn": "দক্ষিণ সুরমা",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_osmaninagar",
    "name": "Osmaninagar",
    "nameBn": "ওসমানী নগর",
    "parentId": "dist_sylhet",
    "type": "upazila"
  },
  {
    "id": "upz_barlekha",
    "name": "Barlekha",
    "nameBn": "বড়লেখা",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_kamolganj",
    "name": "Kamolganj",
    "nameBn": "কমলগঞ্জ",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_kulaura",
    "name": "Kulaura",
    "nameBn": "কুলাউড়া",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_moulvibazar_sadar",
    "name": "Moulvibazar Sadar",
    "nameBn": "মৌলভীবাজার সদর",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_rajnagar",
    "name": "Rajnagar",
    "nameBn": "রাজনগর",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_sreemangal",
    "name": "Sreemangal",
    "nameBn": "শ্রীমঙ্গল",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_juri",
    "name": "Juri",
    "nameBn": "জুড়ী",
    "parentId": "dist_moulvibazar",
    "type": "upazila"
  },
  {
    "id": "upz_nabiganj",
    "name": "Nabiganj",
    "nameBn": "নবীগঞ্জ",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_bahubal",
    "name": "Bahubal",
    "nameBn": "বাহুবল",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_ajmiriganj",
    "name": "Ajmiriganj",
    "nameBn": "আজমিরীগঞ্জ",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_baniachong",
    "name": "Baniachong",
    "nameBn": "বানিয়াচং",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_lakhai",
    "name": "Lakhai",
    "nameBn": "লাখাই",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_chunarughat",
    "name": "Chunarughat",
    "nameBn": "চুনারুঘাট",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_habiganj_sadar",
    "name": "Habiganj Sadar",
    "nameBn": "হবিগঞ্জ সদর",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_madhabpur",
    "name": "Madhabpur",
    "nameBn": "মাধবপুর",
    "parentId": "dist_habiganj",
    "type": "upazila"
  },
  {
    "id": "upz_sunamganj_sadar",
    "name": "Sunamganj Sadar",
    "nameBn": "সুনামগঞ্জ সদর",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_south_sunamganj",
    "name": "South Sunamganj",
    "nameBn": "দক্ষিণ সুনামগঞ্জ",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_bishwambarpur",
    "name": "Bishwambarpur",
    "nameBn": "বিশ্বম্ভরপুর",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_chhatak",
    "name": "Chhatak",
    "nameBn": "ছাতক",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_jagannathpur",
    "name": "Jagannathpur",
    "nameBn": "জগন্নাথপুর",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_dowarabazar",
    "name": "Dowarabazar",
    "nameBn": "দোয়ারাবাজার",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_tahirpur",
    "name": "Tahirpur",
    "nameBn": "তাহিরপুর",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_dharmapasha",
    "name": "Dharmapasha",
    "nameBn": "ধর্মপাশা",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_jamalganj",
    "name": "Jamalganj",
    "nameBn": "জামালগঞ্জ",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_shalla",
    "name": "Shalla",
    "nameBn": "শাল্লা",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_derai",
    "name": "Derai",
    "nameBn": "দিরাই",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_belabo",
    "name": "Belabo",
    "nameBn": "বেলাবো",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_monohardi",
    "name": "Monohardi",
    "nameBn": "মনোহরদী",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_narsingdi_sadar",
    "name": "Narsingdi Sadar",
    "nameBn": "নরসিংদী সদর",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_palash",
    "name": "Palash",
    "nameBn": "পলাশ",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_raipura",
    "name": "Raipura",
    "nameBn": "রায়পুরা",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_shibpur",
    "name": "Shibpur",
    "nameBn": "শিবপুর",
    "parentId": "dist_narsingdi",
    "type": "upazila"
  },
  {
    "id": "upz_kaliganj_gazipur",
    "name": "Kaliganj",
    "nameBn": "কালীগঞ্জ",
    "parentId": "dist_gazipur",
    "type": "upazila"
  },
  {
    "id": "upz_kaliakair",
    "name": "Kaliakair",
    "nameBn": "কালিয়াকৈর",
    "parentId": "dist_gazipur",
    "type": "upazila"
  },
  {
    "id": "upz_kapasia",
    "name": "Kapasia",
    "nameBn": "কাপাসিয়া",
    "parentId": "dist_gazipur",
    "type": "upazila"
  },
  {
    "id": "upz_gazipur_sadar",
    "name": "Gazipur Sadar",
    "nameBn": "গাজীপুর সদর",
    "parentId": "dist_gazipur",
    "type": "upazila"
  },
  {
    "id": "upz_sreepur_gazipur",
    "name": "Sreepur",
    "nameBn": "শ্রীপুর",
    "parentId": "dist_gazipur",
    "type": "upazila"
  },
  {
    "id": "upz_shariatpur_sadar",
    "name": "Shariatpur Sadar",
    "nameBn": "শরিয়তপুর সদর",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_naria",
    "name": "Naria",
    "nameBn": "নড়িয়া",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_zajira",
    "name": "Zajira",
    "nameBn": "জাজিরা",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_gosairhat",
    "name": "Gosairhat",
    "nameBn": "গোসাইরহাট",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_bhedarganj",
    "name": "Bhedarganj",
    "nameBn": "ভেদরগঞ্জ",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_damudya",
    "name": "Damudya",
    "nameBn": "ডামুড্যা",
    "parentId": "dist_shariatpur",
    "type": "upazila"
  },
  {
    "id": "upz_araihazar",
    "name": "Araihazar",
    "nameBn": "আড়াইহাজার",
    "parentId": "dist_narayanganj",
    "type": "upazila"
  },
  {
    "id": "upz_bandar",
    "name": "Bandar",
    "nameBn": "বন্দর",
    "parentId": "dist_narayanganj",
    "type": "upazila"
  },
  {
    "id": "upz_narayanganj_sadar",
    "name": "Narayanganj Sadar",
    "nameBn": "নারায়নগঞ্জ সদর",
    "parentId": "dist_narayanganj",
    "type": "upazila"
  },
  {
    "id": "upz_rupganj",
    "name": "Rupganj",
    "nameBn": "রূপগঞ্জ",
    "parentId": "dist_narayanganj",
    "type": "upazila"
  },
  {
    "id": "upz_sonargaon",
    "name": "Sonargaon",
    "nameBn": "সোনারগাঁ",
    "parentId": "dist_narayanganj",
    "type": "upazila"
  },
  {
    "id": "upz_basail",
    "name": "Basail",
    "nameBn": "বাসাইল",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_bhuapur",
    "name": "Bhuapur",
    "nameBn": "ভুয়াপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_delduar",
    "name": "Delduar",
    "nameBn": "দেলদুয়ার",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_ghatail",
    "name": "Ghatail",
    "nameBn": "ঘাটাইল",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_gopalpur",
    "name": "Gopalpur",
    "nameBn": "গোপালপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_madhupur",
    "name": "Madhupur",
    "nameBn": "মধুপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_mirzapur",
    "name": "Mirzapur",
    "nameBn": "মির্জাপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_nagarpur",
    "name": "Nagarpur",
    "nameBn": "নাগরপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_sakhipur",
    "name": "Sakhipur",
    "nameBn": "সখিপুর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_tangail_sadar",
    "name": "Tangail Sadar",
    "nameBn": "টাঙ্গাইল সদর",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_kalihati",
    "name": "Kalihati",
    "nameBn": "কালিহাতী",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_dhanbari",
    "name": "Dhanbari",
    "nameBn": "ধনবাড়ী",
    "parentId": "dist_tangail",
    "type": "upazila"
  },
  {
    "id": "upz_itna",
    "name": "Itna",
    "nameBn": "ইটনা",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_katiadi",
    "name": "Katiadi",
    "nameBn": "কটিয়াদী",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_bhairab",
    "name": "Bhairab",
    "nameBn": "ভৈরব",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_tarail",
    "name": "Tarail",
    "nameBn": "তাড়াইল",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_hossainpur",
    "name": "Hossainpur",
    "nameBn": "হোসেনপুর",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_pakundia",
    "name": "Pakundia",
    "nameBn": "পাকুন্দিয়া",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_kuliarchar",
    "name": "Kuliarchar",
    "nameBn": "কুলিয়ারচর",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_kishoreganj_sadar",
    "name": "Kishoreganj Sadar",
    "nameBn": "কিশোরগঞ্জ সদর",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_karimgonj",
    "name": "Karimgonj",
    "nameBn": "করিমগঞ্জ",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_bajitpur",
    "name": "Bajitpur",
    "nameBn": "বাজিতপুর",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_austagram",
    "name": "Austagram",
    "nameBn": "অষ্টগ্রাম",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_mithamoin",
    "name": "Mithamoin",
    "nameBn": "মিঠামইন",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_nikli",
    "name": "Nikli",
    "nameBn": "নিকলী",
    "parentId": "dist_kishoreganj",
    "type": "upazila"
  },
  {
    "id": "upz_harirampur",
    "name": "Harirampur",
    "nameBn": "হরিরামপুর",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_saturia",
    "name": "Saturia",
    "nameBn": "সাটুরিয়া",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_manikganj_sadar",
    "name": "Manikganj Sadar",
    "nameBn": "মানিকগঞ্জ সদর",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_gior",
    "name": "Gior",
    "nameBn": "ঘিওর",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_shibaloy",
    "name": "Shibaloy",
    "nameBn": "শিবালয়",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_doulatpur",
    "name": "Doulatpur",
    "nameBn": "দৌলতপুর",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_singiar",
    "name": "Singiar",
    "nameBn": "সিংগাইর",
    "parentId": "dist_manikganj",
    "type": "upazila"
  },
  {
    "id": "upz_savar",
    "name": "Savar",
    "nameBn": "সাভার",
    "parentId": "dist_dhaka",
    "type": "upazila"
  },
  {
    "id": "upz_dhamrai",
    "name": "Dhamrai",
    "nameBn": "ধামরাই",
    "parentId": "dist_dhaka",
    "type": "upazila"
  },
  {
    "id": "upz_keraniganj",
    "name": "Keraniganj",
    "nameBn": "কেরাণীগঞ্জ",
    "parentId": "dist_dhaka",
    "type": "upazila"
  },
  {
    "id": "upz_nawabganj",
    "name": "Nawabganj",
    "nameBn": "নবাবগঞ্জ",
    "parentId": "dist_dhaka",
    "type": "upazila"
  },
  {
    "id": "upz_dohar",
    "name": "Dohar",
    "nameBn": "দোহার",
    "parentId": "dist_dhaka",
    "type": "upazila"
  },
  {
    "id": "upz_munshiganj_sadar",
    "name": "Munshiganj Sadar",
    "nameBn": "মুন্সিগঞ্জ সদর",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_sreenagar",
    "name": "Sreenagar",
    "nameBn": "শ্রীনগর",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_sirajdikhan",
    "name": "Sirajdikhan",
    "nameBn": "সিরাজদিখান",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_louhajanj",
    "name": "Louhajanj",
    "nameBn": "লৌহজং",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_gajaria",
    "name": "Gajaria",
    "nameBn": "গজারিয়া",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_tongibari",
    "name": "Tongibari",
    "nameBn": "টংগীবাড়ি",
    "parentId": "dist_munshiganj",
    "type": "upazila"
  },
  {
    "id": "upz_rajbari_sadar",
    "name": "Rajbari Sadar",
    "nameBn": "রাজবাড়ী সদর",
    "parentId": "dist_rajbari",
    "type": "upazila"
  },
  {
    "id": "upz_goalanda",
    "name": "Goalanda",
    "nameBn": "গোয়ালন্দ",
    "parentId": "dist_rajbari",
    "type": "upazila"
  },
  {
    "id": "upz_pangsa",
    "name": "Pangsa",
    "nameBn": "পাংশা",
    "parentId": "dist_rajbari",
    "type": "upazila"
  },
  {
    "id": "upz_baliakandi",
    "name": "Baliakandi",
    "nameBn": "বালিয়াকান্দি",
    "parentId": "dist_rajbari",
    "type": "upazila"
  },
  {
    "id": "upz_kalukhali",
    "name": "Kalukhali",
    "nameBn": "কালুখালী",
    "parentId": "dist_rajbari",
    "type": "upazila"
  },
  {
    "id": "upz_madaripur_sadar",
    "name": "Madaripur Sadar",
    "nameBn": "মাদারীপুর সদর",
    "parentId": "dist_madaripur",
    "type": "upazila"
  },
  {
    "id": "upz_shibchar",
    "name": "Shibchar",
    "nameBn": "শিবচর",
    "parentId": "dist_madaripur",
    "type": "upazila"
  },
  {
    "id": "upz_kalkini",
    "name": "Kalkini",
    "nameBn": "কালকিনি",
    "parentId": "dist_madaripur",
    "type": "upazila"
  },
  {
    "id": "upz_rajoir",
    "name": "Rajoir",
    "nameBn": "রাজৈর",
    "parentId": "dist_madaripur",
    "type": "upazila"
  },
  {
    "id": "upz_gopalganj_sadar",
    "name": "Gopalganj Sadar",
    "nameBn": "গোপালগঞ্জ সদর",
    "parentId": "dist_gopalganj",
    "type": "upazila"
  },
  {
    "id": "upz_kashiani",
    "name": "Kashiani",
    "nameBn": "কাশিয়ানী",
    "parentId": "dist_gopalganj",
    "type": "upazila"
  },
  {
    "id": "upz_tungipara",
    "name": "Tungipara",
    "nameBn": "টুংগীপাড়া",
    "parentId": "dist_gopalganj",
    "type": "upazila"
  },
  {
    "id": "upz_kotalipara",
    "name": "Kotalipara",
    "nameBn": "কোটালীপাড়া",
    "parentId": "dist_gopalganj",
    "type": "upazila"
  },
  {
    "id": "upz_muksudpur",
    "name": "Muksudpur",
    "nameBn": "মুকসুদপুর",
    "parentId": "dist_gopalganj",
    "type": "upazila"
  },
  {
    "id": "upz_faridpur_sadar",
    "name": "Faridpur Sadar",
    "nameBn": "ফরিদপুর সদর",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_alfadanga",
    "name": "Alfadanga",
    "nameBn": "আলফাডাঙ্গা",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_boalmari",
    "name": "Boalmari",
    "nameBn": "বোয়ালমারী",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_sadarpur",
    "name": "Sadarpur",
    "nameBn": "সদরপুর",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_nagarkanda",
    "name": "Nagarkanda",
    "nameBn": "নগরকান্দা",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_bhanga",
    "name": "Bhanga",
    "nameBn": "ভাঙ্গা",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_charbhadrasan",
    "name": "Charbhadrasan",
    "nameBn": "চরভদ্রাসন",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_madhukhali",
    "name": "Madhukhali",
    "nameBn": "মধুখালী",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_saltha",
    "name": "Saltha",
    "nameBn": "সালথা",
    "parentId": "dist_faridpur",
    "type": "upazila"
  },
  {
    "id": "upz_panchagarh_sadar",
    "name": "Panchagarh Sadar",
    "nameBn": "পঞ্চগড় সদর",
    "parentId": "dist_panchagarh",
    "type": "upazila"
  },
  {
    "id": "upz_debiganj",
    "name": "Debiganj",
    "nameBn": "দেবীগঞ্জ",
    "parentId": "dist_panchagarh",
    "type": "upazila"
  },
  {
    "id": "upz_boda",
    "name": "Boda",
    "nameBn": "বোদা",
    "parentId": "dist_panchagarh",
    "type": "upazila"
  },
  {
    "id": "upz_atwari",
    "name": "Atwari",
    "nameBn": "আটোয়ারী",
    "parentId": "dist_panchagarh",
    "type": "upazila"
  },
  {
    "id": "upz_tetulia",
    "name": "Tetulia",
    "nameBn": "তেতুলিয়া",
    "parentId": "dist_panchagarh",
    "type": "upazila"
  },
  {
    "id": "upz_nawabganj_dinajpur",
    "name": "Nawabganj",
    "nameBn": "নবাবগঞ্জ",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_birganj",
    "name": "Birganj",
    "nameBn": "বীরগঞ্জ",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_ghoraghat",
    "name": "Ghoraghat",
    "nameBn": "ঘোড়াঘাট",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_birampur",
    "name": "Birampur",
    "nameBn": "বিরামপুর",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_parbatipur",
    "name": "Parbatipur",
    "nameBn": "পার্বতীপুর",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_bochaganj",
    "name": "Bochaganj",
    "nameBn": "বোচাগঞ্জ",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_kaharol",
    "name": "Kaharol",
    "nameBn": "কাহারোল",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_fulbari",
    "name": "Fulbari",
    "nameBn": "ফুলবাড়ী",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_dinajpur_sadar",
    "name": "Dinajpur Sadar",
    "nameBn": "দিনাজপুর সদর",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_hakimpur",
    "name": "Hakimpur",
    "nameBn": "হাকিমপুর",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_khansama",
    "name": "Khansama",
    "nameBn": "খানসামা",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_birol",
    "name": "Birol",
    "nameBn": "বিরল",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_chirirbandar",
    "name": "Chirirbandar",
    "nameBn": "চিরিরবন্দর",
    "parentId": "dist_dinajpur",
    "type": "upazila"
  },
  {
    "id": "upz_lalmonirhat_sadar",
    "name": "Lalmonirhat Sadar",
    "nameBn": "লালমনিরহাট সদর",
    "parentId": "dist_lalmonirhat",
    "type": "upazila"
  },
  {
    "id": "upz_kaliganj_lalmonirhat",
    "name": "Kaliganj",
    "nameBn": "কালীগঞ্জ",
    "parentId": "dist_lalmonirhat",
    "type": "upazila"
  },
  {
    "id": "upz_hatibandha",
    "name": "Hatibandha",
    "nameBn": "হাতীবান্ধা",
    "parentId": "dist_lalmonirhat",
    "type": "upazila"
  },
  {
    "id": "upz_patgram",
    "name": "Patgram",
    "nameBn": "পাটগ্রাম",
    "parentId": "dist_lalmonirhat",
    "type": "upazila"
  },
  {
    "id": "upz_aditmari",
    "name": "Aditmari",
    "nameBn": "আদিতমারী",
    "parentId": "dist_lalmonirhat",
    "type": "upazila"
  },
  {
    "id": "upz_syedpur",
    "name": "Syedpur",
    "nameBn": "সৈয়দপুর",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_domar",
    "name": "Domar",
    "nameBn": "ডোমার",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_dimla",
    "name": "Dimla",
    "nameBn": "ডিমলা",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_jaldhaka",
    "name": "Jaldhaka",
    "nameBn": "জলঢাকা",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_kishorganj",
    "name": "Kishorganj",
    "nameBn": "কিশোরগঞ্জ",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_nilphamari_sadar",
    "name": "Nilphamari Sadar",
    "nameBn": "নীলফামারী সদর",
    "parentId": "dist_nilphamari",
    "type": "upazila"
  },
  {
    "id": "upz_sadullapur",
    "name": "Sadullapur",
    "nameBn": "সাদুল্লাপুর",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_gaibandha_sadar",
    "name": "Gaibandha Sadar",
    "nameBn": "গাইবান্ধা সদর",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_palashbari",
    "name": "Palashbari",
    "nameBn": "পলাশবাড়ী",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_saghata",
    "name": "Saghata",
    "nameBn": "সাঘাটা",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_gobindaganj",
    "name": "Gobindaganj",
    "nameBn": "গোবিন্দগঞ্জ",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_sundarganj",
    "name": "Sundarganj",
    "nameBn": "সুন্দরগঞ্জ",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_phulchari",
    "name": "Phulchari",
    "nameBn": "ফুলছড়ি",
    "parentId": "dist_gaibandha",
    "type": "upazila"
  },
  {
    "id": "upz_thakurgaon_sadar",
    "name": "Thakurgaon Sadar",
    "nameBn": "ঠাকুরগাঁও সদর",
    "parentId": "dist_thakurgaon",
    "type": "upazila"
  },
  {
    "id": "upz_pirganj",
    "name": "Pirganj",
    "nameBn": "পীরগঞ্জ",
    "parentId": "dist_thakurgaon",
    "type": "upazila"
  },
  {
    "id": "upz_ranisankail",
    "name": "Ranisankail",
    "nameBn": "রাণীশংকৈল",
    "parentId": "dist_thakurgaon",
    "type": "upazila"
  },
  {
    "id": "upz_haripur",
    "name": "Haripur",
    "nameBn": "হরিপুর",
    "parentId": "dist_thakurgaon",
    "type": "upazila"
  },
  {
    "id": "upz_baliadangi",
    "name": "Baliadangi",
    "nameBn": "বালিয়াডাঙ্গী",
    "parentId": "dist_thakurgaon",
    "type": "upazila"
  },
  {
    "id": "upz_rangpur_sadar",
    "name": "Rangpur Sadar",
    "nameBn": "রংপুর সদর",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_gangachara",
    "name": "Gangachara",
    "nameBn": "গংগাচড়া",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_taragonj",
    "name": "Taragonj",
    "nameBn": "তারাগঞ্জ",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_badargonj",
    "name": "Badargonj",
    "nameBn": "বদরগঞ্জ",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_mithapukur",
    "name": "Mithapukur",
    "nameBn": "মিঠাপুকুর",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_pirgonj",
    "name": "Pirgonj",
    "nameBn": "পীরগঞ্জ",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_kaunia",
    "name": "Kaunia",
    "nameBn": "কাউনিয়া",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_pirgacha",
    "name": "Pirgacha",
    "nameBn": "পীরগাছা",
    "parentId": "dist_rangpur",
    "type": "upazila"
  },
  {
    "id": "upz_kurigram_sadar",
    "name": "Kurigram Sadar",
    "nameBn": "কুড়িগ্রাম সদর",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_nageshwari",
    "name": "Nageshwari",
    "nameBn": "নাগেশ্বরী",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_bhurungamari",
    "name": "Bhurungamari",
    "nameBn": "ভুরুঙ্গামারী",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_phulbari",
    "name": "Phulbari",
    "nameBn": "ফুলবাড়ী",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_rajarhat",
    "name": "Rajarhat",
    "nameBn": "রাজারহাট",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_ulipur",
    "name": "Ulipur",
    "nameBn": "উলিপুর",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_chilmari",
    "name": "Chilmari",
    "nameBn": "চিলমারী",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_rowmari",
    "name": "Rowmari",
    "nameBn": "রৌমারী",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_charrajibpur",
    "name": "Charrajibpur",
    "nameBn": "চর রাজিবপুর",
    "parentId": "dist_kurigram",
    "type": "upazila"
  },
  {
    "id": "upz_sherpur_sadar",
    "name": "Sherpur Sadar",
    "nameBn": "শেরপুর সদর",
    "parentId": "dist_sherpur",
    "type": "upazila"
  },
  {
    "id": "upz_nalitabari",
    "name": "Nalitabari",
    "nameBn": "নালিতাবাড়ী",
    "parentId": "dist_sherpur",
    "type": "upazila"
  },
  {
    "id": "upz_sreebordi",
    "name": "Sreebordi",
    "nameBn": "শ্রীবরদী",
    "parentId": "dist_sherpur",
    "type": "upazila"
  },
  {
    "id": "upz_nokla",
    "name": "Nokla",
    "nameBn": "নকলা",
    "parentId": "dist_sherpur",
    "type": "upazila"
  },
  {
    "id": "upz_jhenaigati",
    "name": "Jhenaigati",
    "nameBn": "ঝিনাইগাতী",
    "parentId": "dist_sherpur",
    "type": "upazila"
  },
  {
    "id": "upz_fulbaria",
    "name": "Fulbaria",
    "nameBn": "ফুলবাড়ীয়া",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_trishal",
    "name": "Trishal",
    "nameBn": "ত্রিশাল",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_bhaluka",
    "name": "Bhaluka",
    "nameBn": "ভালুকা",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_muktagacha",
    "name": "Muktagacha",
    "nameBn": "মুক্তাগাছা",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_mymensingh_sadar",
    "name": "Mymensingh Sadar",
    "nameBn": "ময়মনসিংহ সদর",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_dhobaura",
    "name": "Dhobaura",
    "nameBn": "ধোবাউড়া",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_phulpur",
    "name": "Phulpur",
    "nameBn": "ফুলপুর",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_haluaghat",
    "name": "Haluaghat",
    "nameBn": "হালুয়াঘাট",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_gouripur",
    "name": "Gouripur",
    "nameBn": "গৌরীপুর",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_gafargaon",
    "name": "Gafargaon",
    "nameBn": "গফরগাঁও",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_iswarganj",
    "name": "Iswarganj",
    "nameBn": "ঈশ্বরগঞ্জ",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_nandail",
    "name": "Nandail",
    "nameBn": "নান্দাইল",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_tarakanda",
    "name": "Tarakanda",
    "nameBn": "তারাকান্দা",
    "parentId": "dist_mymensingh",
    "type": "upazila"
  },
  {
    "id": "upz_jamalpur_sadar",
    "name": "Jamalpur Sadar",
    "nameBn": "জামালপুর সদর",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_melandah",
    "name": "Melandah",
    "nameBn": "মেলান্দহ",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_islampur",
    "name": "Islampur",
    "nameBn": "ইসলামপুর",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_dewangonj",
    "name": "Dewangonj",
    "nameBn": "দেওয়ানগঞ্জ",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_sarishabari",
    "name": "Sarishabari",
    "nameBn": "সরিষাবাড়ী",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_madarganj",
    "name": "Madarganj",
    "nameBn": "মাদারগঞ্জ",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_bokshiganj",
    "name": "Bokshiganj",
    "nameBn": "বকশীগঞ্জ",
    "parentId": "dist_jamalpur",
    "type": "upazila"
  },
  {
    "id": "upz_barhatta",
    "name": "Barhatta",
    "nameBn": "বারহাট্টা",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_durgapur_netrokona",
    "name": "Durgapur",
    "nameBn": "দুর্গাপুর",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_kendua",
    "name": "Kendua",
    "nameBn": "কেন্দুয়া",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_atpara",
    "name": "Atpara",
    "nameBn": "আটপাড়া",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_madan",
    "name": "Madan",
    "nameBn": "মদন",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_khaliajuri",
    "name": "Khaliajuri",
    "nameBn": "খালিয়াজুরী",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_kalmakanda",
    "name": "Kalmakanda",
    "nameBn": "কলমাকান্দা",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_mohongonj",
    "name": "Mohongonj",
    "nameBn": "মোহনগঞ্জ",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_purbadhala",
    "name": "Purbadhala",
    "nameBn": "পূর্বধলা",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_netrokona_sadar",
    "name": "Netrokona Sadar",
    "nameBn": "নেত্রকোণা সদর",
    "parentId": "dist_netrokona",
    "type": "upazila"
  },
  {
    "id": "upz_eidgaon",
    "name": "Eidgaon",
    "nameBn": "ঈদগাঁও",
    "parentId": "dist_coxsbazar",
    "type": "upazila"
  },
  {
    "id": "upz_madhyanagar",
    "name": "Madhyanagar",
    "nameBn": "মধ্যনগর",
    "parentId": "dist_sunamganj",
    "type": "upazila"
  },
  {
    "id": "upz_dasar",
    "name": "Dasar",
    "nameBn": "ডাসার",
    "parentId": "dist_madaripur",
    "type": "upazila"
  }
];

// Complete list of 4,540 Unions of Bangladesh
export const defaultUnions: LocationItem[] = unionsData as LocationItem[];
