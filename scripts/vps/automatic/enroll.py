import getpass,pathlib,os
from huggingface_hub import HfApi
os.umask(0o077)
conf=pathlib.Path('/etc/felix-backup')
for attempt in range(3):
    try:
        token=getpass.getpass('Hugging Face token (hidden): ').strip()
        if not token.startswith("hf_"): raise ValueError()
        api=HfApi(token=token)
        owner=api.whoami()['name']
        bucket=owner+'/felix-vps-backups'
        try: info=api.bucket_info(bucket)
        except Exception:
            api.create_bucket(bucket,private=True,exist_ok=True)
            info=api.bucket_info(bucket)
        if not info.private: raise ValueError()
        (conf/'bucket').write_text(bucket)
        (conf/'token').write_text(token)
        print('Private bucket verified')
        break
    except Exception as error:
        print('Cannot verify private bucket. Check permissions.',type(error).__name__,getattr(getattr(error,'response',None),'status_code',''))
