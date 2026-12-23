; ==============================================================================
; Biddalok (বিদ্যালোক) by SoftDows - Canonical Rollback-Safe NSIS Script
; Developed by: Ansar Ahammad (Founder, SoftDows)
; Follows Strict Data-Preservation, Canonical Paths & Explicit Uninstaller Gates
; ==============================================================================

!include "LogicLib.nsh"

!macro customHeader
  !define MUI_FINISHPAGE_RUN_TEXT "বিদ্যালোক এখনই ওপেন করুন (Launch Biddalok)"
  ShowInstDetails show
!macroend

!macro customInit
  ; 1. Canonical registry & directory discovery
  StrCpy $0 ""
  ReadRegStr $0 HKCU "Software\Biddalok by SoftDows" "InstallLocation"
  ${If} $0 == ""
    ReadRegStr $0 HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\com.softdows.biddalok" "UninstallString"
  ${EndIf}
  ${If} $0 == ""
    ReadRegStr $0 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\com.softdows.biddalok" "UninstallString"
  ${EndIf}

  ; Check if canonical app-owned database directory exists
  StrCpy $1 "0"
  ${If} $0 != ""
    StrCpy $1 "1"
  ${ElseIf} ${FileExists} "$APPDATA\Biddalok by SoftDows\*.*"
    StrCpy $1 "1"
  ${ElseIf} ${FileExists} "$LOCALAPPDATA\Programs\biddalok\*.*"
    StrCpy $1 "1"
  ${EndIf}

  ; 2. Existing Installation / Data handling
  ${If} $1 == "1"
    ; Prompt user with clear Upgrade / Keep Data confirmation
    MessageBox MB_YESNOCANCEL|MB_ICONQUESTION \
      "এই কম্পিউটারে ইতোমধ্যে 'বিদ্যালোক' সফটওয়্যার বা প্রাতিষ্ঠানিক ডাটাবেজ পাওয়া গেছে।$\n(Existing Biddalok installation or database detected)$\n$\nপূর্বের সকল ডাটা অক্ষত রেখে নতুন সংস্করণে আপগ্রেড করতে চান?$\n$\n• [Yes / হ্যাঁ]    : পূর্বের ডাটাবেজ অক্ষত রেখে নিরাপদ আপগ্রেড (Upgrade / Keep Data)।$\n• [No / না]       : ডাটাবেজ মুছে একদম ফ্রেশ ইন্সটলেশন অপশন (Fresh Install)।$\n• [Cancel / বাতিল] : ইন্সটলেশন প্রক্রিয়া বন্ধ করুন।" \
      /SD IDYES IDYES keep_data_upgrade IDNO prompt_fresh_wipe

    Quit

    keep_data_upgrade:
      ; Preserve data mode
      WriteRegStr HKCU "Software\Biddalok by SoftDows" "InstallType" "UPGRADE_PRESERVE_DATA"
      WriteRegDWORD HKCU "Software\Biddalok by SoftDows" "KeepData" 1
      
      ; Pre-upgrade safety snapshot of canonical IndexedDB folder
      ${If} ${FileExists} "$APPDATA\Biddalok by SoftDows\IndexedDB\*.*"
        CreateDirectory "$APPDATA\Biddalok by SoftDows\pre_upgrade_backup"
        CopyFiles /SILENT "$APPDATA\Biddalok by SoftDows\IndexedDB\*.*" "$APPDATA\Biddalok by SoftDows\pre_upgrade_backup"
      ${EndIf}
      Goto end_init

    prompt_fresh_wipe:
      ; Secondary explicit confirmation before any data deletion
      MessageBox MB_YESNO|MB_ICONEXCLAMATION \
        "সতর্কতা! ফ্রেশ ইন্সটল করলে পূর্বের সকল শিক্ষার্থী, ফলাফল ও হিসাবের তথ্য স্থায়ীভাবে মুছে যাবে!$\n$\nআপনি কি নিশ্চিত যে আপনার কাছে ডাটাবেজ ব্যাকআপ ফাইল সংরক্ষিত আছে?$\n$\n• [Yes / হ্যাঁ] : পূর্বের অ্যাপ ডাটা মুছে ফ্রেশ ইন্সটল করুন।$\n• [No / না]    : ফিরে যান এবং পূর্বের ডাটা অক্ষত রাখুন (Keep Data)।" \
        /SD IDNO IDYES execute_fresh_wipe IDNO keep_data_upgrade

    execute_fresh_wipe:
      WriteRegStr HKCU "Software\Biddalok by SoftDows" "InstallType" "FRESH"
      WriteRegDWORD HKCU "Software\Biddalok by SoftDows" "KeepData" 0
      ; Only remove exact canonical app-owned directory, never wildcards or parent directories
      RMDir /r "$APPDATA\Biddalok by SoftDows"
      Goto end_init

  ${Else}
    ; Brand new clean install on this computer
    WriteRegStr HKCU "Software\Biddalok by SoftDows" "InstallType" "NEW"
    WriteRegDWORD HKCU "Software\Biddalok by SoftDows" "KeepData" 1
  ${EndIf}

  end_init:
!macroend

!macro customInstall
  DetailPrint "---------------------------------------------------------"
  DetailPrint "বিদ্যালোক (Biddalok) কোর সিস্টেম ও লাইব্রেরি প্রস্তুত করা হচ্ছে..."
  DetailPrint "অফলাইন হাই-পারফরম্যান্স ডাটাবেজ ইঞ্জিন সক্রিয় করা হচ্ছে..."
  DetailPrint "বাংলা ও ইংরেজি ফন্ট এবং ডিজাইন ফ্রেমওয়ার্ক প্রস্তুত..."
  DetailPrint "ডেস্কটপ ও স্টার্ট মেনু শর্টকাট তৈরি করা হচ্ছে..."
  DetailPrint "সিস্টেম সফলভাবে কনফিগার হয়েছে!"
  DetailPrint "---------------------------------------------------------"

  ReadRegStr $2 HKCU "Software\Biddalok by SoftDows" "InstallType"
  ${If} $2 == "UPGRADE_PRESERVE_DATA"
    MessageBox MB_OK|MB_ICONINFORMATION \
      "অভিনন্দন! আপনার পূর্বের সকল প্রাতিষ্ঠানিক তথ্য অক্ষত রেখে বিদ্যালোক সফলভাবে আপগ্রেড হয়েছে।" \
      /SD IDOK
  ${Else}
    MessageBox MB_OK|MB_ICONINFORMATION \
      "মাশাআল্লাহ! আপনার কম্পিউটারে ‘বিদ্যালোক’ সফলভাবে ইন্সটল হয়েছে। এখনই ব্যবহার শুরু করতে ওপেন বাটনে ক্লিক করুন।" \
      /SD IDOK
  ${EndIf}
!macroend

!macro customUnInstall
  ; Uninstaller DEFAULTS to preserving user database
  MessageBox MB_YESNO|MB_ICONQUESTION \
    "বিদ্যালোক আনইনস্টল প্রক্রিয়া শুরু হচ্ছে।$\n$\nআপনার বিদ্যালয়ের প্রাতিষ্ঠানিক ডাটাবেজ ও শিক্ষার্থী তথ্যসমূহ এই পিসিতে সংরক্ষিত রাখা হবে (Default / Recommended)।$\n$\nআপনি কি ডাটাবেজ অক্ষত রেখে শুধু অ্যাপ্লিকেশনটি সরাতে চান?$\n$\n• [Yes / হ্যাঁ] : ডাটাবেজ ও সেটিংস অক্ষত থাকবে (ভবিষ্যতে পুনরায় ব্যবহারের জন্য)।$\n$\n• [No / না]    : সকল প্রাতিষ্ঠানিক ডাটা চিরতরে মুছে ফেলার অপশন।" \
    /SD IDYES IDYES preserve_user_data IDNO confirm_data_destruction

  preserve_user_data:
    DetailPrint "Preserving user institutional database in: $APPDATA\Biddalok by SoftDows"
    DetailPrint "Application binaries and shortcuts will be uninstalled cleanly."
    Goto finish_uninst

  confirm_data_destruction:
    ; Explicit tertiary confirmation warning
    MessageBox MB_YESNO|MB_ICONSTOP \
      "চূড়ান্ত সতর্কতা! ডাটাবেজ মুছে দিলে সকল শিক্ষার্থীর প্রোফাইল, ফলাফল, এডমিট কার্ড ও অ্যাকাউন্টিং তথ্য চিরতরে নষ্ট হয়ে যাবে!$\n$\nক্যানোনিক্যাল পাথ: $APPDATA\Biddalok by SoftDows$\n$\nআপনি কি নিশ্চিত যে আপনার কাছে এক্সপোর্টকৃত ব্যাকআপ কপি আছে এবং আপনি এটি ডিলিট করতে চান?" \
      /SD IDNO IDYES delete_only_app_data IDNO preserve_user_data

  delete_only_app_data:
    DetailPrint "Removing exact canonical app data directory..."
    ; Strictly delete only canonical app-owned directory; NEVER delete AppData root or wildcards
    RMDir /r "$APPDATA\Biddalok by SoftDows"
    DeleteRegKey HKCU "Software\Biddalok by SoftDows"

  finish_uninst:
!macroend
