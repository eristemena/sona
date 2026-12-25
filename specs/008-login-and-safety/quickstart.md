# Quickstart

## Start

```bash
nvm use 26
npm install
npm run web:copy-data
npm run web:setup
npm run web
```

`web:setup` asks for the password with hidden input and moves the API keys. Then open
<http://127.0.0.1:5003>.

## Check by hand, on a copy of the data

1. Private window: `/`, a wrong address, an API call and an `/audio/…` address give no data.
2. Five wrong passwords: the page says how long to wait. The right password is refused too.
3. Restart the server, log in: same lessons and cards. Close and open the browser: still logged in.
4. Phone-sized window: the login page fits.
5. Settings: "key is set", no key field. "Test" passes with the real key, and fails with a fake one.
6. One new sentence lesson, one word explanation, one new clip.
7. Import a public article. Import `http://127.0.0.1:5003/` and `http://192.168.1.1/`: refused.
8. Log out: the login page, and "back" shows no data.
9. Search the database files for the keys: nothing.
10. Desktop app: `npm run build` still builds it.
