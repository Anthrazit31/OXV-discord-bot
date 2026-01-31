const https = require('https');
const http = require('http');
const net = require('net');
const url = require('url');
const dns = require('dns');

require('dotenv').config();

console.log('--- DIAGNOSTIC START ---');
console.log('Time:', new Date().toISOString());
console.log('Node Version:', process.version);
console.log('Platform:', process.platform);

// 1. Check ENV Variables present
console.log('\n[1] Checking Environment Variables...');
const requiredVars = ['TOKEN', 'MONGO_URI', 'CLIENT_ID', 'GUILD_ID'];
requiredVars.forEach(v => {
    if (process.env[v]) {
        console.log(`✅ ${v} is set.`);
    } else {
        console.log(`❌ ${v} is MISSING!`);
    }
});

// 2. Analyze MongoDB URI
console.log('\n[2] Analyzing MongoDB URI...');
const mongoURI = process.env.MONGO_URI || '';
if (mongoURI.includes('@')) {
    // Mask password
    const safeURI = mongoURI.replace(/:([^@]+)@/, ':****@');
    console.log(`URI Format: ${safeURI}`);

    // Check for specific port in URI
    if (mongoURI.includes(':2083')) {
        console.log('⚠️ Notice: MongoDB URI explicitly contains port 2083.');
    } else {
        console.log('ℹ️ MongoDB URI does not explicitly specify port 2083 (default is usually 27017).');
    }
} else {
    console.log('❌ MongoDB URI seems invalid or missing.');
}

// 3. DNS Lookup Test
const traceHosts = [
    'discord.com',
    'gateway.discord.gg',
    'google.com'
];

console.log('\n[3] DNS Lookup Tests...');
traceHosts.forEach(host => {
    dns.lookup(host, (err, address, family) => {
        if (err) {
            console.log(`❌ DNS Lookup failed for ${host}: ${err.message}`);
        } else {
            console.log(`✅ DNS Lookup for ${host}: ${address} (Family: IPv${family})`);
        }
    });
});

// 4. Port Connectivity Test (Failing IP)
const targetIP = '162.159.138.234'; // One of the failing IPs
const targetPort = 2083;

console.log(`\n[4] Testing Connection to ${targetIP}:${targetPort}...`);
const socket = new net.Socket();
socket.setTimeout(5000);

socket.on('connect', () => {
    console.log(`✅ Successfully connected to ${targetIP}:${targetPort}`);
    socket.destroy();
});

socket.on('timeout', () => {
    console.log(`❌ Connection timed out to ${targetIP}:${targetPort}`);
    socket.destroy();
});

socket.on('error', (err) => {
    console.log(`❌ Connection error to ${targetIP}:${targetPort}: ${err.message}`);
});

socket.connect(targetPort, targetIP);
