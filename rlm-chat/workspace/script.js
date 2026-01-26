document.addEventListener('DOMContentLoaded', () => {
    const waitlistForm = document.getElementById('waitlist-form');

    if (waitlistForm) {
        waitlistForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const email = document.getElementById('email').value;
            
            // In a real app, this would be an API call
            console.log(`Email submitted: ${email}`);
            
            // Feedback to user
            const button = waitlistForm.querySelector('button');
            const originalText = button.textContent;
            
            button.disabled = true;
            button.textContent = 'Joined!';
            
            setTimeout(() => {
                waitlistForm.reset();
                button.disabled = false;
                button.textContent = originalText;
                alert('Thank you for joining our waitlist!');
            }, 1000);
        });
    }

    // Smooth scrolling for nav links
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth'
                });
            }
        });
    });
});