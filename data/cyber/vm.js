// Percorso MACCHINA VIRTUALE: 10 laboratori da fare FUORI dall'app, su macchine proprie o
// piattaforme legali (Bandit online, PortSwigger Academy, Hack The Box Starting Point, TryHackMe,
// VM vulnerabili proprie come Metasploitable2/DVWA in rete solo-host).
// L'app fa da quaderno: obiettivo, comandi utili, checklist spuntabile, note, campo "fatto/flag".
// Nessun exploit gira qui dentro.

export const WARNING = 'Esegui questi laboratori solo su macchine tue o su piattaforme che autorizzano espressamente il test. Attaccare sistemi altrui è illegale.';

export default [
  {
    id: 'bandit', title: 'OverTheWire Bandit (online)', where: 'bandit.labs.overthewire.org — SSH, gratuito', ext: 'https://overthewire.org/wargames/bandit/',
    goal: 'Rifai dal vivo i primi livelli di Bandit via SSH, poi prosegui oltre dove arriva il percorso Terminale dell\'app.',
    cmds: ['ssh bandit0@bandit.labs.overthewire.org -p 2220', 'ls -la; file ./-', 'cat readme', 'find / -user bandit7 -group bandit6 -size 33c 2>/dev/null'],
    steps: ['Connettiti a bandit0 (password: bandit0).', 'Leggi la password di bandit1 e sali di livello con un nuovo ssh.', 'Arriva almeno al livello 15 (SSL/openssl s_client).', 'Annota le differenze rispetto al simulatore dell\'app.'],
  },
  {
    id: 'portswigger-sqli', title: 'PortSwigger: SQL injection (online)', where: 'Web Security Academy — gratuito, in browser', ext: 'https://portswigger.net/web-security/sql-injection',
    goal: 'Completa i lab "SQLi UNION" e "SQLi login bypass" sulla Academy di PortSwigger.',
    cmds: ["' OR 1=1 --", "' ORDER BY 3 --", "' UNION SELECT username, password FROM users --"],
    steps: ['Crea l\'account gratuito sulla Web Security Academy.', 'Fai il lab di bypass del login (come il lab SQLi dell\'app, ma reale).', 'Fai un lab UNION per estrarre dati da un\'altra tabella.', 'Usa Burp Suite Community per intercettare la richiesta.'],
  },
  {
    id: 'portswigger-xss', title: 'PortSwigger: XSS (online)', where: 'Web Security Academy — gratuito', ext: 'https://portswigger.net/web-security/cross-site-scripting',
    goal: 'Risolvi i lab di XSS riflesso e memorizzato.',
    cmds: ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', "'-alert(1)-'"],
    steps: ['Lab "Reflected XSS into HTML context".', 'Lab "Stored XSS".', 'Osserva come il contesto (HTML, attributo, JS) cambia il payload.'],
  },
  {
    id: 'htb-starting', title: 'Hack The Box: Starting Point', where: 'hackthebox.com — tier gratuito, via VPN', ext: 'https://app.hackthebox.com/starting-point',
    goal: 'Completa le prime macchine "Starting Point" (Meow, Fawn, Dancing): enumerazione e primo accesso.',
    cmds: ['nmap -sV -sC <IP>', 'telnet <IP>; ftp <IP>', 'smbclient -L //<IP>/ -N'],
    steps: ['Scarica la configurazione OpenVPN e connettiti.', 'Macchina Meow: telnet, login debole.', 'Fawn: FTP anonimo. Dancing: condivisione SMB.', 'Prendi la flag user.txt di ciascuna.'],
  },
  {
    id: 'tryhackme', title: 'TryHackMe: percorso base', where: 'tryhackme.com — molte room gratuite, in browser', ext: 'https://tryhackme.com/',
    goal: 'Completa le room "Linux Fundamentals" e "Nmap".',
    cmds: ['nmap -sC -sV -oN scan.txt <IP>', 'gobuster dir -u http://<IP> -w /usr/share/wordlists/dirb/common.txt'],
    steps: ['Room Linux Fundamentals 1-3 (ripasso del terminale).', 'Room Nmap: impara le opzioni di scansione.', 'Usa la AttackBox nel browser se non vuoi installare nulla.'],
  },
  {
    id: 'dvwa', title: 'DVWA sulla tua Kali', where: 'VM tua, rete solo-host (host-only)', ext: 'https://github.com/digininja/DVWA',
    goal: 'Installa DVWA e sfrutta le vulnerabilità a livello "low", poi prova "medium".',
    cmds: ['docker run --rm -it -p 127.0.0.1:80:80 ghcr.io/digininja/dvwa', 'Command Injection: 127.0.0.1; cat /etc/passwd', 'File Inclusion: ?page=../../../../etc/passwd'],
    steps: ['Avvia DVWA (Docker o su Kali) legata a 127.0.0.1.', 'Prova SQLi, Command Injection, File Inclusion, XSS a livello low.', 'Alza a medium e guarda come cambiano i filtri.', 'Annota come aggiri ogni filtro.'],
  },
  {
    id: 'metasploitable', title: 'Metasploitable 2', where: 'VM vulnerabile tua, rete solo-host', ext: 'https://docs.rapid7.com/metasploit/metasploitable-2/',
    goal: 'Enumera i servizi di Metasploitable 2 e ottieni una shell.',
    cmds: ['nmap -sV <IP-VM>', 'msfconsole', 'use exploit/unix/ftp/vsftpd_234_backdoor'],
    steps: ['Importa la VM e mettila in rete host-only (mai esposta a internet).', 'Scansiona: tanti servizi vecchi e vulnerabili.', 'Sfrutta la backdoor di vsftpd 2.3.4, oppure Samba.', 'Verifica chi sei con id.'],
  },
  {
    id: 'linpeas', title: 'Privilege escalation con linPEAS', where: 'Su una VM dove hai già un accesso base', ext: 'https://github.com/peass-ng/PEASS-ng',
    goal: 'Da un accesso utente, trova una via per diventare root.',
    cmds: ['./linpeas.sh | tee linpeas.txt', 'find / -perm -4000 -type f 2>/dev/null', 'sudo -l'],
    steps: ['Porta linpeas sulla VM e lancialo.', 'Cerca binari SUID insoliti e regole sudo (come i livelli 31-32 dell\'app).', 'Controlla cron e file scrivibili.', 'Ottieni root e leggi /root/root.txt.'],
  },
  {
    id: 'johnhash', title: 'Cracking di hash con John/Hashcat', where: 'Sul tuo PC, su hash tuoi', ext: 'https://www.openwall.com/john/',
    goal: 'Crea qualche hash e craccalo con una wordlist (come l\'esercizio Python, ma con strumenti veri).',
    cmds: ['echo -n pallet | md5sum', 'john --format=raw-md5 --wordlist=rockyou.txt hash.txt', 'hashcat -m 0 hash.txt rockyou.txt'],
    steps: ['Genera 3-4 hash MD5/SHA1 di parole note.', 'Craccali con John usando rockyou.txt.', 'Prova lo stesso con hashcat (usa la GPU).', 'Rifletti: perché le password lunghe e casuali resistono?'],
  },
  {
    id: 'wireshark', title: 'Analisi di traffico con Wireshark', where: 'Sul tuo PC / rete di laboratorio', ext: 'https://www.wireshark.org/',
    goal: 'Cattura del traffico e trova credenziali in chiaro (protocolli non cifrati).',
    cmds: ['filtro: http.request.method == "POST"', 'filtro: ftp || telnet', 'Segui il flusso TCP (Follow TCP Stream)'],
    steps: ['Cattura mentre fai un login su un servizio HTTP/FTP di prova TUO.', 'Filtra il traffico e trova user/password in chiaro.', 'Rifai su HTTPS e verifica che non si legga più nulla.', 'Collega al perché nel percorso Terminale si usa openssl s_client.'],
  },
];
