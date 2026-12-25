from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('notes', '0005_draftnote'),
    ]

    operations = [
        migrations.CreateModel(
            name='WritingTime',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('day', models.DateField()),
                ('seconds', models.PositiveIntegerField(default=0)),
                ('owner', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='writing_days', to=settings.AUTH_USER_MODEL)),
            ],
            options={'ordering': ['-day'], 'unique_together': {('owner', 'day')}},
        ),
    ]
