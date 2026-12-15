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
grep -m1 -A90 "handleHostException" tum.txt | cut -c1-400 > hata.txt
grep -E "ReactNativeJS" tum.txt | head -60 >> hata.txt
note kayit hata.txt

# Makine adreslerini dosya ve satıra çevir
map=$(find android -name 'index.android.bundle.map' -path '*release*' | head -1)
echo "harita: $map" > cozum.txt
for adres in $(grep -oE "anonymous@1:[0-9]+" hata.txt | awk '!gorulen[$0]++' | cut -d: -f2 | head -20); do
  echo "$adres -> $(npx metro-symbolicate "$map" 1 "$adres" 2>&1 | tr '\n' ' ')" >> cozum.txt
done
note cozum cozum.txt
