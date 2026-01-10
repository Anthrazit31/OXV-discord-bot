const express = require('express'); // Auto-update system v1.1
const bodyParser = require('body-parser');
const crypto = require('crypto');
const { exec } = require('child_process');
const config = require('../config');

module.exports = (client) => {
    const app = express();
    const PORT = 3000;

    // Use raw buffer for signature verification
    app.use(bodyParser.json({
        verify: (req, res, buf) => {
            req.rawBody = buf;
        }
    }));

    app.post('/webhook', (req, res) => {
        const signature = req.headers['x-hub-signature-256'];
        if (!signature) {
            console.error('Webhook Error: No signature provided.');
            return res.status(401).send('No signature');
        }

        const hmac = crypto.createHmac('sha256', config.webhookSecret);
        hmac.update(req.rawBody);
        const expectedSignature = 'sha256=' + hmac.digest('hex');

        if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
            console.error('Webhook Error: Invalid signature.');
            return res.status(403).send('Invalid signature');
        }

        const event = req.headers['x-github-event'];
        if (event === 'push') {
            console.log('Received valid push event from GitHub. Cloning updates...');

            // Execute git pull
            exec('git pull', (err, stdout, stderr) => {
                if (err) {
                    console.error('Git Pull Error:', err);
                    return res.status(500).send('Git pull failed');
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
    });

    app.listen(PORT, () => {
        console.log(`Webhook listener running on port ${PORT}`);
    });
};
