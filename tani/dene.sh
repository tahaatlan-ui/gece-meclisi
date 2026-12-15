#!/bin/bash
# APK'yı sanal telefonda açar, çökme kaydını GitHub'a not olarak yazar.
note() { # başlık, dosya
  local body
  body=$(head -c 60000 "$2" | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')
  echo "::notice title=$1::${body}"
}
adb install -r apk/app-release.apk > kurulum.txt 2>&1
note kurulum kurulum.txt
adb logcat -c
adb shell monkey -p com.gecemeclisi.oyun -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
sleep 40
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb shell dumpsys activity activities | grep -m3 -i resumed; } > durum.txt
note durum durum.txt
adb exec-out screencap -p > ekran.png
adb logcat -d > tum.txt
grep -E "FATAL|AndroidRuntime|ReactNativeJS|ReactNative:|SoLoader|UnsatisfiedLink|Fatal signal| F DEBUG|Exception" tum.txt | head -150 > hata.txt
note kayit hata.txt
