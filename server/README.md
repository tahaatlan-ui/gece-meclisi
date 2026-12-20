# Gece Meclisi çevrim içi odaları

Bu servis mobil uygulamadan bağımsız olarak çalışır. Node.js 22 veya üzeriyle depo kökünde aşağıdaki komutları kullanın.

```sh
npm --prefix server install
npm --prefix server test
npm --prefix server start
```

Sunucu varsayılan olarak 127.0.0.1 üzerinde 8787 portunu dinler. Portu PORT değişkeniyle ayarlayabilirsiniz. İnternet erişimi için sertifikalı alan adınızda WebSocket destekli bir ters vekil kullanın. Örnek Caddy yapılandırmasındaki adresi kendi alan adınızla değiştirin.

```caddyfile
oyun.example.org {
  reverse_proxy 127.0.0.1:8787
}
```

Online menüsüne kendi wss:// adresinizi girin. Lobide paylaş düğmesiyle üretilen tam daveti arkadaşlarınıza gönderin. Katılan oyuncular aynı menüye daveti yapıştırır. Herkes protokol 18 kullanan sürümde olmalı.

## İşletme ve gizlilik

- Özel gruplara yöneliktir. Sunucuyu sadece güvendiğiniz kişilerle kullanın. Oda kodunu ve yeniden bağlanma belirtecini günlüklerde tutmayın. Ters vekilde istek hızını ve IP başına bağlantı sayısını sınırlayın.
- TLS sunucuya kadar korur. Sunucu rolleri, sohbeti ve ses paketlerini işler. Arkadaşlar cihazda kayıtlı takma adlardır. Hesap doğrulaması yoktur.
- Kurucu ayrıldığında aynı sunucuda sıradaki bağlı oyuncu yönetimi alır. Telefondan açılan doğrudan Wi-Fi odalarında mevcut onaylı devir geçerlidir.
- Tek sunucu süreci kullanın. Oyun bellekte tutulur. Son oyuncu ayrılınca oda 90 saniye sonra silinir. Sunucu yeniden başlarsa etkin maçlar kaybolur.
