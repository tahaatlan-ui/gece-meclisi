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
adb logcat -d | grep -A60 -m1 "FATAL EXCEPTION" | cut -c34-430 > fatal.txt
note fatal fatal.txt
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb shell dumpsys activity activities | grep -m3 -i resumed; } > durum.txt
note durum durum.txt
adb exec-out screencap -p > ekran.png
adb logcat -d > tum.txt
grep -m1 -A90 "handleHostException" tum.txt | cut -c1-400 > hata.txt
grep -E "ReactNativeJS" tum.txt | head -60 >> hata.txt
note kayit hata.txt


foto() { # ad: ekranı küçültüp not olarak yaz
  adb exec-out screencap -p > "$1.png"
  convert "$1.png" -resize 800x800 -quality 55 "$1.jpg"
  echo "::notice title=foto-$1::$(base64 -w0 "$1.jpg" | head -c 60000)"
}
foto menu
python3 tani/dokun.py yaz "Your nickname" Ali
python3 tani/dokun.py dokun "Create Room"
sleep 12
foto lobi
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb logcat -d | grep -E "FATAL|E ReactNativeJS|Fatal signal" | head -20; } > son.txt
note son son.txt
