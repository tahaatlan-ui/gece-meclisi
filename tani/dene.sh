#!/bin/bash
# APK'yı sanal telefonda açar, çökme kaydını GitHub'a not olarak yazar.
note() { # başlık, dosya
  local body
  body=$(head -c 60000 "$2" | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')
  echo "::notice title=$1::${body}"
}
adb install -r apk/app-release.apk > kurulum.txt 2>&1
adb logcat -c
adb shell monkey -p com.gecemeclisi.oyun -c android.intent.category.LAUNCHER 1 > /dev/null 2>&1
sleep 45
# Yavaş sanal telefonda çıkan "Pixel Launcher yanıt vermiyor" penceresini kapat.
python3 tani/dokun.py dokun "Wait" > /dev/null
sleep 8
adb logcat -d | grep -A60 -m1 "FATAL EXCEPTION" | cut -c34-430 > fatal.txt
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb shell dumpsys activity activities | grep -m3 -i resumed; } > durum.txt
adb exec-out screencap -p > ekran.png
adb logcat -d > tum.txt
grep -m1 -A90 "handleHostException" tum.txt | cut -c1-400 > hata.txt
grep -E "ReactNativeJS" tum.txt | head -60 >> hata.txt


foto() { # ad: ekranı küçültüp not olarak yaz
  adb exec-out screencap -p > "$1.png"
  convert "$1.png" -resize 560x560 -quality 40 "$1.jpg" 2>&1 | head -2
  echo "foto $1: $(stat -c%s "$1.png" "$1.jpg" 2>&1 | tr '\n' ' ')"
  base64 -w0 "$1.jpg" > "$1.b64"
  split -b 3800 "$1.b64" "$1.parca-"
  local n=0
  for f in "$1".parca-*; do echo "::notice title=foto-$1-$n::$(cat "$f")"; n=$((n+1)); [ $n -ge 8 ] && break; done
}
foto menu
python3 tani/dokun.py yaz "Your nickname" Ali
python3 tani/dokun.py dokun "Create Room"
sleep 12
foto lobi
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb logcat -d | grep -E "FATAL|E ReactNativeJS|Fatal signal" | head -20; } > son.txt
cat durum.txt son.txt | head -30 > ozet.txt
note ozet ozet.txt
