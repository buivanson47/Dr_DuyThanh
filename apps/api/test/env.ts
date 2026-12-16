process.env.DATABASE_URL = process.env.DATABASE_URL!.replace(/\/clinic(\?|$)/, '/clinic_test$1');
if (!process.env.DATABASE_URL.includes('clinic_test')) throw new Error('Refusing to run tests outside clinic_test');
process.env.OPENROUTER_API_KEY = '';
process.env.CAPTCHA_DISABLED = 'true'; // Bài kiểm thử captcha tự bật lại.
process.env.FILE_STORAGE_DIR = '/tmp/claude-1000/dt-test-files';
