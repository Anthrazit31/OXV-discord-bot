const express = require('express'); // Auto-update system v1.2
const crypto = require('crypto');
const { exec } = require('child_process');
const config = require('../config');

module.exports = (client) => {
    const app = express();
    const PORT = 3000;

    // Use express.json with verify to capture raw body
    // This allows us to verify the specific signature provided by GitHub
    app.use(express.json({
        verify: (req, res, buf) => {
            req.rawBody = buf;
        }
    }));

    // Fallback for urlencoded if user selected that in GitHub
    app.use(express.urlencoded({
        extended: true,
        verify: (req, res, buf) => {
            req.rawBody = buf;
        }
    }));

    app.post('/webhook', (req, res) => {
        const signature = req.headers['x-hub-signature-256'];

        // Safety checks
        if (!process.env.GITHUB_WEBHOOK_SECRET && !config.webhookSecret) {
            console.error('Webhook Error: GITHUB_WEBHOOK_SECRET not set in .env or config!');
            return res.status(500).send('Server configuration error');
        }

        if (!signature) {
            console.error('Webhook Error: No signature provided.');
            return res.status(401).send('No signature');
        }

        if (!req.rawBody) {
            console.error('Webhook Error: Could not capture raw body. Check Content-Type (received: ' + req.headers['content-type'] + ').');
            return res.status(400).send('Payload parsing failed: No rawBody');
        }

        try {
            const secret = process.env.GITHUB_WEBHOOK_SECRET || config.webhookSecret;
            const hmac = crypto.createHmac('sha256', secret);
            hmac.update(req.rawBody);
            const expectedSignature = 'sha256=' + hmac.digest('hex');

            if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
                console.error('Webhook Error: Invalid signature.');
                return res.status(403).send('Invalid signature');
            }

            const event = req.headers['x-github-event'];
            if (event === 'push') {
                console.log('Received valid push event from GitHub. Cloning updates...');

                // Execute git fetch and reset hard (safer for deployment) followed by npm install
                // This avoids merge conflicts and 'identity unknown' errors by forcing the local state to match the remote.
                console.log('Executing: git fetch --all && git reset --hard origin/main && npm install');

                exec('git fetch --all && git reset --hard origin/main && npm install', (err, stdout, stderr) => {
                    if (err) {
                        console.error('Update Error:', err);
                        return res.status(500).send('Update failed (Git Fetch/Reset or NPM Install)');
                    }

                    console.log('Git Pull Output:', stdout);
                    if (stderr) console.error('Git Pull Stderr:', stderr);

                    res.status(200).send('Updated successfully. Restarting...');

                    // Restart the bot
                    console.log('Restarting bot in 2 seconds...');
                    setTimeout(() => {
                        process.exit(0); // Batch script loop will restart it
                    }, 2000);
                });
            } else {
                res.status(200).send('Event ignored');
            }
        } catch (error) {
            console.error('Webhook Processing Error:', error);
            res.status(500).send('Internal Server Error');
        }
    });

    app.listen(PORT, () => {
        console.log(`Webhook listener running on port ${PORT}`);
    });
};
