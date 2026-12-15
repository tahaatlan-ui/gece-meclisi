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


iz() { echo "$1 pid=$(adb shell pidof com.gecemeclisi.oyun) t=$(adb shell date +%T) $(adb shell dumpsys activity activities | grep -m1 topResumedActivity | grep -oE 'u0 [^ ]+')" >> iz.txt; }
kapat() { for i in 1 2 3; do python3 tani/dokun.py dokun "Wait" > /dev/null; sleep 3; done; }
foto() { # ad düzey: ekranı küçültüp not olarak yaz
  adb exec-out screencap -p > "$1.png"
  python3 -c "from PIL import Image; im=Image.open('$1.png').convert('RGB'); im.thumbnail((520,520)); im.save('$1.jpg',quality=32)" 2> "$1.hata" \
    || { pip install -q pillow > /dev/null 2>&1; python3 -c "from PIL import Image; im=Image.open('$1.png').convert('RGB'); im.thumbnail((520,520)); im.save('$1.jpg',quality=32)" 2> "$1.hata"; }
  [ -f "$1.jpg" ] || { echo "::$2 title=foto-$1-hata::$(head -c 300 "$1.hata" | tr '\n' ' ')"; return; }
  base64 -w0 "$1.jpg" > "$1.b64"
  split -b 4000 "$1.b64" "$1.parca-"
  local n=0
  for f in "$1".parca-*; do echo "::$2 title=foto-$1-$n::$(cat "$f")"; n=$((n+1)); [ $n -ge 8 ] && break; done
}
iz acilis
kapat
iz bekle
python3 tani/dokun.py yaz "Your nickname" Ali
iz takma-ad
kapat
foto menu notice
iz menu
python3 tani/dokun.py dokun "Create Room"
sleep 12
iz oda
kapat
for i in 1 2 3 4 5; do python3 tani/dokun.py dokun "+ Add bot" > /dev/null; sleep 2; done
iz botlar
python3 tani/dokun.py dokun "Start game"
sleep 40
iz oyun
kapat
foto oyun error
iz son
{ echo "pid: $(adb shell pidof com.gecemeclisi.oyun)"; adb logcat -d | grep -E "FATAL EXCEPTION|E ReactNativeJS|Fatal signal|THREE\." | head -20 | cut -c34-300; } > son.txt
cat durum.txt son.txt | head -30 > ozet.txt
note ozet ozet.txt
adb logcat -b all -d > hepsi.txt
{ cat iz.txt
  grep -E "gecemeclisi" hepsi.txt | grep -E "am_proc_died|am_crash|am_anr|am_kill|am_proc_start|has died|Killing|ANR in|Force (finishing|stopping)|lowmemorykiller|WIN DEATH" | head -25 | cut -c1-260
  grep -E "Fatal signal|>>> com.gecemeclisi|Process: com.gecemeclisi|OutOfMemory|lowmemorykiller: Kill|GL_OUT|EGL_BAD" hepsi.txt | head -15 | cut -c1-260
} > olay.txt
note olay olay.txt
grep -A45 -m1 -E "Process: com.gecemeclisi|>>> com.gecemeclisi" hepsi.txt | cut -c20-320 > cokme.txt
[ -s cokme.txt ] && note cokme cokme.txt
true
