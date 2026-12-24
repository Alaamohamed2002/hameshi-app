from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('notes', '0003_note_deleted_at'),
    ]

    operations = [
        migrations.AddField(
            model_name='note',
            name='fav',
            field=models.BooleanField(default=False),
        ),
    ]
