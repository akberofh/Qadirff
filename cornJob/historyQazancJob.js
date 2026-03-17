import cron from 'node-cron';
import { historyQazanc } from '../config/historyQazanc.js';

// Cron ifadəsi: Hər gün saat 23:00-da çalış.
const cronExpression = '0 23 * * *';

console.log("Aylıq qazanctarixcesi cron işi planlaşdırılır...");

// 'async' açar sözü birbaşa buraya əlavə edilməlidir
const historyQazancJob = cron.schedule(cronExpression, async () => {

    try {
        const today = new Date();

        // Sabahı hesablamaq üçün bugünə 1 gün əlavə edirik
        const tomorrow = new Date();
        tomorrow.setDate(today.getDate() + 1);

        // Sabahın tarix nömrəsini yoxlayırıq
        if (tomorrow.getDate() === 1) {

            // --- BU GÜN AYIN SON GÜNÜDÜR ---
            console.log(`✅ Ayın sonu ( ${today.toLocaleDateString('az-AZ')} 23:00 ): Aylıq tapşırıq icra edilir...`);

            // Aylıq tapşırığınızı burada icra edin:
            const result = await historyQazanc();
            
            // Nəticəni yoxlaya bilərsiniz (isteğe bağlı)
            console.log("Aylıq qazanctarixcesi tapşırıq tamamlandı. Nəticə:", result);
            // ---------------------------------

        } else {
            // Bu gün ayın son günü deyil
            console.log(`... Cron yoxlaması ( ${today.toLocaleDateString('az-AZ')} 23:00 ): Ayın sonu deyil, atlanır.`);
        }
    } catch (error) {
        // Async funksiyalarda xətaları tutmaq vacibdir
        console.error('❌ Cron tapşırığı zamanı xəta baş verdi:', error.message);
    }

}, {
    scheduled: true,
    timezone: 'Asia/Baku',
});

historyQazancJob.start();

export default historyQazancJob;

console.log(`Cron işi ${cronExpression} (Baku time) ifadəsi ilə hər gün qazanctarixcesi yoxlama üçün quruldu.`);