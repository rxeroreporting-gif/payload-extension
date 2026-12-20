# Payload - Chrome Extension
By **Arman R Bhardwaj**

## Kya karta hai
- Atlas order page par **Fetch Payload** -> Webhooks > Order placed khud khulta hai
- **Copy Payload** -> compact JSON copy (Excel ke liye ready)
- **Merchant ID -1** wale items dikhata hai -> Correct ID likho -> **Replace & Copy**
- Naya update aane par team ko image ke saath popup **sirf 1 baar** dikhta hai

## Install (test ke liye, 1 minute)
1. Chrome me `chrome://extensions` kholo
2. Upar right me **Developer mode** ON karo
3. **Load unpacked** -> `payload-extension` folder chuno
4. Atlas ka order page kholo (pehle se khula ho to F5) -> toolbar me Payload icon

## Team ke PC par auto-update (sabse best)
**Chrome Web Store (Unlisted)** use karo:
1. https://chrome.google.com/webstore/devconsole par developer account (one-time $5)
2. `payload-extension.zip` upload karo -> Visibility = **Unlisted**
3. Team ko store link bhejo, ek click me install
4. Naya version: `manifest.json` me `"version"` badhao (1.0.1), zip dobara upload karo
   -> Chrome sabke PC par kuch ghanto me apne aap update kar deta hai (extension khud bhi check karta hai)

Load unpacked wala install auto-update nahi hota.

## "New update" popup (bina dobara upload kiye)
1. GitHub par repo banao: `payload-updates` (Public)
2. `update-feed/announcement.json` aur `update-banner.png` upload karo
3. `config.js` me `YOUR-USERNAME` apne GitHub username se badlo (1 baar), aur ek baar version upload karo
4. Jab bhi team ko kuch batana ho: `announcement.json` me **id** naya karo (jaise `2027-01-update-002`), title/message/image badlo
   -> 1 ghante ke andar sabke Chrome me popup + NEW badge aayega, har PC par sirf **1 baar**

Dhyan: popup me sirf text/image aa sakta hai. Naya feature/code chahiye to extension ka naya version upload karna padega (Chrome ka rule).

## Files
- `manifest.json`  - extension settings
- `config.js`      - update feed ka link
- `whatsnew.json`  - naye version ke baad dikhne wala built-in popup
- `popup/`         - UI (Payload header, Arman R Bhardwaj footer)
- `content/`       - Atlas page se payload capture
- `update-feed/`   - GitHub par daalne wali sample file
